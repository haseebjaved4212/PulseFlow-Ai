import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './context/AuthContext';
import AuthScreen from './components/AuthScreen';
import Sidebar, { type NavTab } from './components/Sidebar';
import Header from './components/Header';
import DashboardOverview from './components/DashboardOverview';
import AiCopyGenerator from './components/AiCopyGenerator';
import PublishingCalendar from './components/PublishingCalendar';
import QueueManager from './components/QueueManager';
import AutomationPanel from './components/AutomationPanel';
import BrandSettingsPanel from './components/BrandSettingsPanel';
import ChannelsPanel from './components/ChannelsPanel';
import AnalyticsPanel from './components/AnalyticsPanel';
import PostModal, { type PostDraftInput } from './components/PostModal';
import ConfirmDialog from './components/ConfirmDialog';
import Toast, { type ToastState } from './components/Toast';
import {
  createPostDoc,
  deleteContentTemplateDoc,
  deletePostDoc,
  logActivity,
  markPostPublishOutcome,
  recordAutomationExecutionDoc,
  saveBrandSettingsDoc,
  saveContentTemplateDoc,
  subscribeActivityLogs,
  subscribeAutomationLogs,
  subscribeAutomationRules,
  subscribeBrandSettings,
  subscribePosts,
  subscribeScheduledJobs,
  subscribeTemplates,
  toggleAutomationRuleDoc,
  transitionPostStatus,
  updateAutomationConfigDoc,
  updatePostDoc
} from './services/firestoreService';
import {
  cancelServerJobsForPost,
  executePlatformPublish,
  registerServerScheduledJob,
  triggerSchedulerTick
} from './services/api';
import {
  PLATFORMS,
  type ActivityLogRecord,
  type AutomationLogRecord,
  type AutomationRuleRecord,
  type BrandSettingsRecord,
  type ContentTemplateRecord,
  type PlatformId,
  type PostRecord,
  type ScheduledJobRecord,
  type WritingTone
} from './types/domain';
import { buildDateTimeForDateKey, buildRelativeFutureIso, formatTimeInTimezone } from './utils/dateUtils';
import type { QueueTab } from './utils/postValidation';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  action: () => Promise<void>;
}

export default function App() {
  const { user, profile, authReady, profileLoading, timezone } = useAuth();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [queueInitialTab, setQueueInitialTab] = useState<QueueTab>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persisted Firestore collections
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [jobs, setJobs] = useState<ScheduledJobRecord[]>([]);
  const [rules, setRules] = useState<AutomationRuleRecord[]>([]);
  const [automationLogs, setAutomationLogs] = useState<AutomationLogRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>([]);
  const [brandSettings, setBrandSettings] = useState<BrandSettingsRecord | null>(null);
  const [templates, setTemplates] = useState<ContentTemplateRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Editor, confirm & toast states
  const [modalDraft, setModalDraft] = useState<PostDraftInput | null>(null);
  const [modalExisting, setModalExisting] = useState<PostRecord | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const postsRef = useRef<PostRecord[]>([]);

  postsRef.current = posts;

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Real-time Firestore subscriptions (strictly auth-gated on user + initialized profile)
  useEffect(() => {
    if (!user || !profile) {
      setPosts([]);
      setJobs([]);
      setRules([]);
      setAutomationLogs([]);
      setActivityLogs([]);
      setBrandSettings(null);
      setTemplates([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let postsLoaded = false;

    const unsubPosts = subscribePosts(user.uid, (items) => {
      setPosts(items);
      if (!postsLoaded) {
        postsLoaded = true;
        setDataLoading(false);
      }
    });
    const unsubJobs = subscribeScheduledJobs(user.uid, setJobs);
    const unsubRules = subscribeAutomationRules(user.uid, setRules);
    const unsubAutoLogs = subscribeAutomationLogs(user.uid, setAutomationLogs);
    const unsubActivity = subscribeActivityLogs(user.uid, setActivityLogs);
    const unsubBrand = subscribeBrandSettings(user.uid, setBrandSettings);
    const unsubTemplates = subscribeTemplates(user.uid, setTemplates);

    return () => {
      unsubPosts();
      unsubJobs();
      unsubRules();
      unsubAutoLogs();
      unsubActivity();
      unsubBrand();
      unsubTemplates();
    };
  }, [user, profile]);

  // Reconcile scheduled posts into server durable job store & process due jobs
  const handleSyncDueJobs = useCallback(
    async (silent = false) => {
      if (!user) return;
      try {
        // Ensure active scheduled posts exist in server scheduler store (idempotent)
        const scheduledPosts = postsRef.current.filter(
          (p) => p.status === 'scheduled' && Boolean(p.scheduledAt)
        );
        for (const p of scheduledPosts) {
          await registerServerScheduledJob({
            postId: p.id,
            platform: p.platform,
            title: p.title,
            content: p.content,
            mediaUrls: p.mediaUrls,
            scheduledFor: p.scheduledAt
          });
        }

        const tick = await triggerSchedulerTick();
        let syncedCount = 0;

        for (const result of tick.processed) {
          const matchingPost = postsRef.current.find((p) => p.id === result.postId);
          if (!matchingPost || matchingPost.status === 'published') continue;

          if (result.status === 'completed') {
            await markPostPublishOutcome(user.uid, matchingPost.id, matchingPost.platform, matchingPost.title, {
              success: true,
              mode: result.resultMode === 'live' ? 'live' : 'demo',
              externalPostId: result.externalPostId || `job-${result.id}`,
              publishedAt: result.publishedAt || new Date().toISOString()
            });
            syncedCount += 1;
          } else if (result.status === 'failed') {
            await markPostPublishOutcome(user.uid, matchingPost.id, matchingPost.platform, matchingPost.title, {
              success: false,
              mode: result.resultMode === 'live' ? 'live' : 'demo',
              externalPostId: '',
              publishedAt: '',
              errorMessage: result.lastError || 'Scheduled job failed after max retries.'
            });
            syncedCount += 1;
          }
        }

        if (!silent) {
          if (syncedCount > 0) {
            notify(`Scheduler processed ${syncedCount} due job(s).`, 'success');
          } else {
            notify('Scheduler checked: no scheduled posts are due right now.', 'info');
          }
        }
      } catch (err) {
        if (!silent) {
          notify(err instanceof Error ? err.message : 'Unable to sync scheduled jobs.', 'error');
        }
      }
    },
    [user, notify]
  );

  // Light 60s background reconciliation while signed in
  useEffect(() => {
    if (!user || !profile) return;
    const timer = window.setInterval(() => {
      void handleSyncDueJobs(true);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [user, profile, handleSyncDueJobs]);

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------

  const openNewPostModal = (overrides: Partial<PostDraftInput> = {}) => {
    setModalExisting(null);
    setModalDraft({
      title: '',
      content: '',
      platform: 'linkedin',
      status: 'scheduled',
      scheduledAt: buildRelativeFutureIso(1, 10, 0),
      hashtags: [],
      mediaUrls: [],
      aiGenerated: false,
      ...overrides
    });
  };

  const openEditPostModal = (post: PostRecord) => {
    setModalExisting(post);
    setModalDraft({
      id: post.id,
      title: post.title,
      content: post.content,
      platform: post.platform,
      status: post.status,
      scheduledAt: post.scheduledAt,
      hashtags: post.hashtags,
      mediaUrls: post.mediaUrls,
      aiGenerated: post.aiGenerated,
      publishMode: post.publishMode,
      externalPostId: post.externalPostId,
      errorMessage: post.errorMessage,
      publishedAt: post.publishedAt
    });
  };

  const handleSavePost = async (draft: PostDraftInput) => {
    if (!user) return;
    if (draft.id) {
      await updatePostDoc(user.uid, draft.id, {
        title: draft.title,
        content: draft.content,
        platform: draft.platform,
        status: draft.status,
        scheduledAt: draft.scheduledAt,
        timezone,
        hashtags: draft.hashtags,
        mediaUrls: draft.mediaUrls
      });
      if (draft.status === 'scheduled' && draft.scheduledAt) {
        await registerServerScheduledJob({
          postId: draft.id,
          platform: draft.platform,
          title: draft.title,
          content: draft.content,
          mediaUrls: draft.mediaUrls,
          scheduledFor: draft.scheduledAt
        });
      } else if (draft.status === 'cancelled' || draft.status === 'draft') {
        await cancelServerJobsForPost(draft.id).catch(() => undefined);
      }
      notify(`Updated "${draft.title}".`, 'success');
    } else {
      const postId = await createPostDoc(user.uid, {
        title: draft.title,
        content: draft.content,
        platform: draft.platform,
        status: draft.status,
        scheduledAt: draft.scheduledAt,
        timezone,
        hashtags: draft.hashtags,
        mediaUrls: draft.mediaUrls,
        aiGenerated: draft.aiGenerated
      });
      if (draft.status === 'scheduled' && draft.scheduledAt) {
        await registerServerScheduledJob({
          postId,
          platform: draft.platform,
          title: draft.title,
          content: draft.content,
          mediaUrls: draft.mediaUrls,
          scheduledFor: draft.scheduledAt
        });
      }
      notify(
        draft.status === 'scheduled'
          ? `Scheduled "${draft.title}" for ${PLATFORMS[draft.platform].label}.`
          : `Saved "${draft.title}" as ${draft.status}.`,
        'success'
      );
    }
    setModalDraft(null);
    setModalExisting(null);
  };

  const handleDuplicatePost = async (source: PostDraftInput | PostRecord) => {
    if (!user) return;
    await createPostDoc(user.uid, {
      title: `${source.title} (Copy)`.slice(0, 160),
      content: source.content,
      platform: source.platform,
      status: 'draft',
      scheduledAt: '',
      timezone,
      hashtags: source.hashtags || [],
      mediaUrls: source.mediaUrls || [],
      aiGenerated: Boolean(source.aiGenerated)
    });
    setModalDraft(null);
    setModalExisting(null);
    notify(`Duplicated "${source.title}" into Drafts.`, 'success');
  };

  const handlePublishNow = async (post: PostRecord) => {
    if (!user) return;
    if (post.status === 'published') {
      notify('This post is already published.', 'info');
      return;
    }

    try {
      const result = await executePlatformPublish({
        postId: post.id,
        platform: post.platform,
        title: post.title,
        content: post.content,
        mediaUrls: post.mediaUrls
      });

      await markPostPublishOutcome(user.uid, post.id, post.platform, post.title, {
        success: result.success,
        mode: result.mode,
        externalPostId: result.externalPostId,
        publishedAt: result.publishedAt
      });
      await cancelServerJobsForPost(post.id).catch(() => undefined);
      setModalDraft(null);
      setModalExisting(null);
      notify(
        result.mode === 'live'
          ? `Published "${post.title}" live to ${PLATFORMS[post.platform].label}.`
          : `Published "${post.title}" in Demo Publishing Mode (no live OAuth credentials configured).`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Publishing failed.';
      await markPostPublishOutcome(user.uid, post.id, post.platform, post.title, {
        success: false,
        mode: 'demo',
        externalPostId: '',
        publishedAt: '',
        errorMessage: msg
      });
      notify(msg, 'error');
    }
  };

  const handleRescheduleCalendarPost = async (post: PostRecord, newDateKey: string) => {
    if (!user) return;
    const prevTime = formatTimeInTimezone(post.scheduledAt || '', timezone);
    const timeSlot = prevTime !== '--:--' ? prevTime : '10:00';
    const nextIso = buildDateTimeForDateKey(newDateKey, timeSlot);

    await updatePostDoc(user.uid, post.id, {
      title: post.title,
      content: post.content,
      platform: post.platform,
      status: 'scheduled',
      scheduledAt: nextIso,
      timezone,
      hashtags: post.hashtags,
      mediaUrls: post.mediaUrls
    });
    await registerServerScheduledJob({
      postId: post.id,
      platform: post.platform,
      title: post.title,
      content: post.content,
      mediaUrls: post.mediaUrls,
      scheduledFor: nextIso
    }).catch(() => undefined);

    notify(`Rescheduled "${post.title}" to ${newDateKey} at ${timeSlot}.`, 'success');
  };

  const requestDeletePost = (postId: string, title?: string) => {
    if (!user) return;
    setConfirmState({
      title: 'Delete post permanently?',
      description: `This removes "${title || 'this post'}" and cancels any associated queued jobs.`,
      confirmLabel: 'Delete Post',
      tone: 'danger',
      action: async () => {
        await cancelServerJobsForPost(postId).catch(() => undefined);
        await deletePostDoc(user.uid, postId);
        setModalDraft(null);
        setModalExisting(null);
        notify('Post deleted.', 'info');
      }
    });
  };

  const requestCancelSchedule = (post: PostRecord) => {
    if (!user) return;
    setConfirmState({
      title: 'Cancel scheduled publication?',
      description: `"${post.title}" will be moved to Cancelled status and removed from the publishing queue.`,
      confirmLabel: 'Cancel Schedule',
      tone: 'danger',
      action: async () => {
        await cancelServerJobsForPost(post.id).catch(() => undefined);
        await transitionPostStatus(user.uid, post.id, post.platform, post.title, 'cancelled', post.scheduledAt);
        notify(`Cancelled schedule for "${post.title}".`, 'info');
      }
    });
  };

  const handleRetryFailed = async (post: PostRecord) => {
    if (!user) return;
    const retrySlot = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await transitionPostStatus(user.uid, post.id, post.platform, post.title, 'scheduled', retrySlot, '');
    await registerServerScheduledJob({
      postId: post.id,
      platform: post.platform,
      title: post.title,
      content: post.content,
      mediaUrls: post.mediaUrls,
      scheduledFor: retrySlot
    }).catch(() => undefined);
    notify(`Re-queued "${post.title}" for retry in 15 minutes.`, 'success');
  };

  const handleNavigate = (tab: NavTab, filter?: string) => {
    if (tab === 'queue' && filter) {
      setQueueInitialTab(filter as QueueTab);
    }
    setActiveTab(tab);
  };

  const runConfirmAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  // -------------------------------------------------------------------------
  // Auth Gate
  // -------------------------------------------------------------------------

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-6 space-y-3 text-center">
          <div className="font-display text-base font-semibold">PulseFlow AI</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {profileLoading ? 'Initializing your workspace...' : 'Checking authentication session...'}
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const sidebarCounts = {
    scheduled: posts.filter((p) => p.status === 'scheduled').length,
    queue: posts.filter((p) => p.status === 'scheduled' || p.status === 'pending_review' || p.status === 'failed').length,
    activeRules: rules.filter((r) => r.enabled).length
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        counts={sidebarCounts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 min-h-screen flex flex-col">
        <Header
          activeTab={activeTab}
          onNewPost={() => openNewPostModal()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardOverview
              posts={posts}
              rules={rules}
              activityLogs={activityLogs}
              timezone={timezone}
              loading={dataLoading}
              onNavigate={handleNavigate}
              onCreatePost={() => openNewPostModal()}
              onEditPost={openEditPostModal}
              onPublishNow={handlePublishNow}
            />
          )}

          {activeTab === 'ai-studio' && (
            <AiCopyGenerator
              brandSettings={brandSettings}
              templates={templates}
              onSaveDraftFromAi={async (payload) => {
                await createPostDoc(user.uid, {
                  title: payload.title,
                  content: payload.content,
                  platform: payload.platform,
                  status: 'draft',
                  scheduledAt: '',
                  timezone,
                  hashtags: payload.hashtags,
                  mediaUrls: [],
                  aiGenerated: true
                });
                notify(`Saved "${payload.title}" to Drafts.`, 'success');
              }}
              onScheduleFromAi={(payload) => {
                openNewPostModal({
                  title: payload.title,
                  content: payload.content,
                  platform: payload.platform,
                  status: 'scheduled',
                  scheduledAt: buildRelativeFutureIso(1, 10, 0),
                  hashtags: payload.hashtags,
                  aiGenerated: true
                });
              }}
              onLogAiGeneration={async (platform, topic, count) => {
                await logActivity(user.uid, {
                  eventType: 'ai_generated',
                  title: `Generated ${count} ${PLATFORMS[platform].label} variation(s)`,
                  detail: topic,
                  platform
                });
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'calendar' && (
            <PublishingCalendar
              posts={posts}
              timezone={timezone}
              onCreateForDate={(dateKey) =>
                openNewPostModal({
                  status: 'scheduled',
                  scheduledAt: buildDateTimeForDateKey(dateKey, '10:00')
                })
              }
              onEditPost={openEditPostModal}
              onReschedulePost={handleRescheduleCalendarPost}
              onNotify={notify}
            />
          )}

          {activeTab === 'queue' && (
            <QueueManager
              posts={posts}
              jobs={jobs}
              timezone={timezone}
              initialTab={queueInitialTab}
              onEditPost={openEditPostModal}
              onDuplicatePost={handleDuplicatePost}
              onCancelSchedule={requestCancelSchedule}
              onRetryFailed={handleRetryFailed}
              onPublishNow={handlePublishNow}
              onDeletePost={(post) => requestDeletePost(post.id, post.title)}
              onSyncDueJobs={() => handleSyncDueJobs(false)}
              onNotify={notify}
            />
          )}

          {activeTab === 'automations' && (
            <AutomationPanel
              rules={rules}
              logs={automationLogs}
              posts={posts}
              brandSettings={brandSettings}
              timezone={timezone}
              onToggleRule={async (ruleId, enabled) => {
                await toggleAutomationRuleDoc(ruleId, enabled);
                notify(enabled ? 'Automation rule enabled.' : 'Automation rule paused.', 'info');
              }}
              onUpdateRuleConfig={updateAutomationConfigDoc}
              onRecordExecution={(rule, outcome) => recordAutomationExecutionDoc(user.uid, rule, outcome)}
              onCreateRepurposedDrafts={async (items) => {
                for (const item of items) {
                  await createPostDoc(user.uid, {
                    title: item.title,
                    content: item.content,
                    platform: item.platform,
                    status: 'pending_review',
                    scheduledAt: '',
                    timezone,
                    hashtags: item.hashtags,
                    mediaUrls: [],
                    aiGenerated: true
                  });
                }
                notify(`Saved ${items.length} repurposed post(s) to Pending Review.`, 'success');
              }}
              onApplyHashtagsToPost={async (post, tags) => {
                if (post.status === 'published') {
                  notify('Published posts cannot be modified. Duplicate the post to update hashtags.', 'error');
                  return;
                }
                const merged = Array.from(new Set([...post.hashtags, ...tags])).slice(0, 30);
                await updatePostDoc(user.uid, post.id, {
                  title: post.title,
                  content: post.content,
                  platform: post.platform,
                  status: post.status,
                  scheduledAt: post.scheduledAt,
                  timezone: post.timezone,
                  hashtags: merged,
                  mediaUrls: post.mediaUrls
                });
                notify(`Applied ${tags.length} hashtags to "${post.title}".`, 'success');
              }}
              onApplyQueueSlot={async (post, scheduledAt) => {
                await updatePostDoc(user.uid, post.id, {
                  title: post.title,
                  content: post.content,
                  platform: post.platform,
                  status: 'scheduled',
                  scheduledAt,
                  timezone,
                  hashtags: post.hashtags,
                  mediaUrls: post.mediaUrls
                });
                await registerServerScheduledJob({
                  postId: post.id,
                  platform: post.platform,
                  title: post.title,
                  content: post.content,
                  mediaUrls: post.mediaUrls,
                  scheduledFor: scheduledAt
                }).catch(() => undefined);
                notify(`Scheduled "${post.title}" into proposed queue slot.`, 'success');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'brand' && (
            <BrandSettingsPanel
              brandSettings={brandSettings}
              templates={templates}
              onSaveBrandSettings={(settings) => saveBrandSettingsDoc(user.uid, settings)}
              onSaveTemplate={async (input: {
                id?: string;
                name: string;
                category: string;
                platform: PlatformId;
                tone: WritingTone;
                topicTemplate: string;
                descriptionTemplate: string;
                ctaPreference: string;
              }) => {
                await saveContentTemplateDoc(user.uid, input);
              }}
              onDeleteTemplate={async (templateId) => {
                await deleteContentTemplateDoc(templateId);
                notify('Template deleted.', 'info');
              }}
              onOpenInAiStudio={() => setActiveTab('ai-studio')}
              onNotify={notify}
            />
          )}

          {activeTab === 'channels' && <ChannelsPanel />}

          {activeTab === 'analytics' && (
            <AnalyticsPanel
              posts={posts}
              jobs={jobs}
              rules={rules}
              activityLogs={activityLogs}
              timezone={timezone}
            />
          )}
        </main>
      </div>

      <PostModal
        open={Boolean(modalDraft)}
        initialPost={modalDraft}
        existingRecord={modalExisting}
        timezone={timezone}
        onClose={() => {
          setModalDraft(null);
          setModalExisting(null);
        }}
        onSave={handleSavePost}
        onDelete={(postId) => requestDeletePost(postId, modalDraft?.title)}
        onDuplicate={handleDuplicatePost}
        onPublishNow={handlePublishNow}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        tone={confirmState?.tone || 'danger'}
        busy={confirmBusy}
        onConfirm={() => void runConfirmAction()}
        onCancel={() => setConfirmState(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
