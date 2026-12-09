import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Play,
  Settings2,
  Sparkles,
  X
} from 'lucide-react';
import {
  PLATFORM_LIST,
  PLATFORMS,
  type AutomationLogRecord,
  type AutomationRuleRecord,
  type BrandSettingsRecord,
  type PlatformId,
  type PostRecord
} from '../types/domain';
import {
  repurposePostWithAi,
  runBestTimeAssistantApi,
  runQueueAssistantApi,
  suggestHashtagsWithAi
} from '../services/api';
import { formatReadableDateTime } from '../utils/dateUtils';

interface AutomationPanelProps {
  rules: AutomationRuleRecord[];
  logs: AutomationLogRecord[];
  posts: PostRecord[];
  brandSettings: BrandSettingsRecord | null;
  timezone: string;
  onToggleRule: (ruleId: string, enabled: boolean) => Promise<void>;
  onUpdateRuleConfig: (
    ruleId: string,
    updates: {
      name: string;
      description: string;
      trigger: string;
      action: string;
      enabled: boolean;
      configSummary: string;
      targetPlatforms: PlatformId[];
      preferredHour: string;
    }
  ) => Promise<void>;
  onRecordExecution: (
    rule: AutomationRuleRecord,
    outcome: {
      idempotencyKey: string;
      status: 'success' | 'failed' | 'skipped';
      summary: string;
      itemsAffected: number;
      errorMessage?: string;
    }
  ) => Promise<void>;
  onCreateRepurposedDrafts: (
    items: Array<{ platform: PlatformId; title: string; content: string; hashtags: string[] }>
  ) => Promise<void>;
  onApplyHashtagsToPost: (post: PostRecord, tags: string[]) => Promise<void>;
  onApplyQueueSlot: (post: PostRecord, scheduledAt: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

interface RepurposePreviewItem {
  platform: PlatformId;
  title: string;
  content: string;
  hashtags: string[];
  charCount: number;
  charLimit: number;
  isWithinLimit: boolean;
  selected: boolean;
}

export default function AutomationPanel({
  rules,
  logs,
  posts,
  brandSettings,
  timezone,
  onToggleRule,
  onUpdateRuleConfig,
  onRecordExecution,
  onCreateRepurposedDrafts,
  onApplyHashtagsToPost,
  onApplyQueueSlot,
  onNotify
}: AutomationPanelProps) {
  const [selectedSourcePostId, setSelectedSourcePostId] = useState<string>('');
  const [bestTimePlatform, setBestTimePlatform] = useState<PlatformId>('linkedin');
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);
  const [editingRule, setEditingRule] = useState<AutomationRuleRecord | null>(null);
  const [configPlatforms, setConfigPlatforms] = useState<PlatformId[]>([]);
  const [configHour, setConfigHour] = useState('10:00');
  const [configSummary, setConfigSummary] = useState('');

  // Human-review preview states (automations never silently alter posts without user review)
  const [repurposePreview, setRepurposePreview] = useState<RepurposePreviewItem[]>([]);
  const [hashtagPreview, setHashtagPreview] = useState<{
    post: PostRecord;
    suggestions: Array<{ tag: string; rationale: string; selected: boolean }>;
  } | null>(null);
  const [queuePreview, setQueuePreview] = useState<{
    note: string;
    recommendations: Array<{ postId: string; title: string; platform: PlatformId; suggestedAt: string }>;
  } | null>(null);
  const [bestTimePreview, setBestTimePreview] = useState<{
    platformLabel: string;
    recommendedDays: string[];
    recommendedHours: string[];
    disclaimer: string;
  } | null>(null);

  const sourcePosts = useMemo(
    () => posts.filter((p) => p.content.trim().length > 10),
    [posts]
  );

  const activeSourcePost =
    sourcePosts.find((p) => p.id === selectedSourcePostId) || sourcePosts[0] || null;

  const makeIdempotencyKey = (ruleId: string, scope: string): string => {
    const minuteBucket = new Date().toISOString().slice(0, 16);
    return `auto_${ruleId}_${scope}_${minuteBucket}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 150);
  };

  const hasRecentExecution = (key: string): boolean =>
    logs.some((log) => log.idempotencyKey === key && log.status === 'success');

  const openConfigModal = (rule: AutomationRuleRecord) => {
    setEditingRule(rule);
    setConfigPlatforms(rule.targetPlatforms.length ? rule.targetPlatforms : ['linkedin', 'x']);
    setConfigHour(rule.preferredHour || '10:00');
    setConfigSummary(rule.configSummary || '');
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    const platforms: PlatformId[] = configPlatforms.length ? configPlatforms : ['linkedin'];
    await onUpdateRuleConfig(editingRule.id, {
      name: editingRule.name,
      description: editingRule.description,
      trigger: editingRule.trigger,
      action: editingRule.action,
      enabled: editingRule.enabled,
      configSummary: configSummary.trim() || editingRule.configSummary,
      targetPlatforms: platforms,
      preferredHour: configHour || '10:00'
    });
    setEditingRule(null);
    onNotify(`Updated configuration for "${editingRule.name}".`, 'success');
  };

  const handleRunRule = async (rule: AutomationRuleRecord) => {
    if (!rule.enabled) {
      onNotify(`Enable "${rule.name}" before running it.`, 'info');
      return;
    }

    const scope =
      rule.type === 'best_time_assistant'
        ? bestTimePlatform
        : activeSourcePost?.id || 'workspace';
    const idempotencyKey = makeIdempotencyKey(rule.id, scope);

    if (hasRecentExecution(idempotencyKey)) {
      await onRecordExecution(rule, {
        idempotencyKey: `${idempotencyKey}_skip`,
        status: 'skipped',
        summary: 'Skipped duplicate trigger within the same 1-minute idempotency window.',
        itemsAffected: 0
      });
      onNotify('Duplicate run prevented by idempotency guard. Wait one minute or select a different post.', 'info');
      return;
    }

    setRunningRuleId(rule.id);
    try {
      if (rule.type === 'content_repurposing') {
        if (!activeSourcePost) {
          throw new Error('Select a source post with copy before running Content Repurposing.');
        }
        const targets = (rule.targetPlatforms.length ? rule.targetPlatforms : (['instagram', 'facebook', 'x'] as PlatformId[])).filter(
          (p) => p !== activeSourcePost.platform
        );
        const targetPlatforms: PlatformId[] = targets.length ? targets : (['linkedin', 'x'] as PlatformId[]).filter((p) => p !== activeSourcePost.platform);

        const res = await repurposePostWithAi({
          sourceTitle: activeSourcePost.title,
          sourceContent: activeSourcePost.content,
          sourcePlatform: activeSourcePost.platform,
          targetPlatforms,
          brandSettings
        });

        setRepurposePreview(res.repurposed.map((item) => ({ ...item, selected: true })));
        await onRecordExecution(rule, {
          idempotencyKey,
          status: 'success',
          summary: `Generated ${res.repurposed.length} repurposed drafts from "${activeSourcePost.title}" for review.`,
          itemsAffected: res.repurposed.length
        });
        onNotify(`Generated ${res.repurposed.length} repurposed drafts ready for your review below.`, 'success');
      } else if (rule.type === 'ai_hashtags') {
        if (!activeSourcePost) {
          throw new Error('Select a post to analyze before running AI Hashtag Suggestions.');
        }
        const res = await suggestHashtagsWithAi({
          topic: activeSourcePost.title,
          content: activeSourcePost.content,
          platform: activeSourcePost.platform,
          brandSettings
        });
        setHashtagPreview({
          post: activeSourcePost,
          suggestions: res.hashtags.map((h) => ({ ...h, selected: true }))
        });
        await onRecordExecution(rule, {
          idempotencyKey,
          status: 'success',
          summary: `Suggested ${res.hashtags.length} curated hashtags for "${activeSourcePost.title}".`,
          itemsAffected: res.hashtags.length
        });
        onNotify(`Suggested ${res.hashtags.length} hashtags for review below.`, 'success');
      } else if (rule.type === 'queue_assistant') {
        const drafts = posts
          .filter((p) => p.status === 'draft' || p.status === 'pending_review')
          .map((p) => ({ id: p.id, title: p.title, platform: p.platform }));
        if (drafts.length === 0) {
          await onRecordExecution(rule, {
            idempotencyKey,
            status: 'skipped',
            summary: 'No draft or pending-review posts available for queue slot assignment.',
            itemsAffected: 0
          });
          onNotify('All posts are already scheduled or published.', 'info');
          return;
        }
        const existingScheduledSlots = posts
          .filter((p) => p.status === 'scheduled' && p.scheduledAt)
          .map((p) => ({ platform: p.platform, scheduledAt: p.scheduledAt }));

        const res = await runQueueAssistantApi({
          drafts,
          existingScheduledSlots,
          preferredHour: rule.preferredHour || '10:00',
          timezone
        });
        setQueuePreview(res);
        await onRecordExecution(rule, {
          idempotencyKey,
          status: 'success',
          summary: `Proposed ${res.recommendations.length} conflict-free future slots for drafts.`,
          itemsAffected: res.recommendations.length
        });
        onNotify(`Proposed ${res.recommendations.length} conflict-free queue slots below.`, 'success');
      } else if (rule.type === 'best_time_assistant') {
        const res = await runBestTimeAssistantApi({
          platform: bestTimePlatform,
          preferredHour: rule.preferredHour || undefined,
          timezone
        });
        setBestTimePreview({
          platformLabel: res.platformLabel,
          recommendedDays: res.recommendedDays,
          recommendedHours: res.recommendedHours,
          disclaimer: res.disclaimer
        });
        await onRecordExecution(rule, {
          idempotencyKey,
          status: 'success',
          summary: `Returned estimated posting windows for ${res.platformLabel} (${timezone}).`,
          itemsAffected: res.recommendedHours.length
        });
        onNotify(`Loaded estimated posting windows for ${res.platformLabel}.`, 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Automation execution failed.';
      await onRecordExecution(rule, {
        idempotencyKey,
        status: 'failed',
        summary: `Failed running ${rule.name}`,
        itemsAffected: 0,
        errorMessage: msg
      });
      onNotify(msg, 'error');
    } finally {
      setRunningRuleId(null);
    }
  };

  const handleConfirmRepurposed = async () => {
    const selected = repurposePreview.filter((item) => item.selected && item.isWithinLimit);
    if (selected.length === 0) {
      onNotify('Select at least one valid variation to save as draft.', 'error');
      return;
    }
    await onCreateRepurposedDrafts(
      selected.map((s) => ({
        platform: s.platform,
        title: s.title,
        content: s.content,
        hashtags: s.hashtags
      }))
    );
    setRepurposePreview([]);
  };

  const handleConfirmHashtags = async () => {
    if (!hashtagPreview) return;
    const chosen = hashtagPreview.suggestions.filter((s) => s.selected).map((s) => s.tag);
    if (chosen.length === 0) {
      onNotify('Select at least one hashtag to apply.', 'error');
      return;
    }
    await onApplyHashtagsToPost(hashtagPreview.post, chosen);
    setHashtagPreview(null);
  };

  return (
    <div className="space-y-6">
      {/* Execution Context Bar */}
      <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold">Automation Execution Context</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All AI-driven automations pause for human review before modifying posts or creating drafts.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[480px]">
          <div>
            <label htmlFor="auto-source-post" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Source Post (Repurposing &amp; Hashtags)
            </label>
            <select
              id="auto-source-post"
              value={activeSourcePost?.id || ''}
              onChange={(e) => setSelectedSourcePostId(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-xs border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            >
              {sourcePosts.length === 0 ? (
                <option value="">No posts available</option>
              ) : (
                sourcePosts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{PLATFORMS[p.platform].shortLabel}] {p.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="auto-best-platform" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Target Channel (Best-Time Assistant)
            </label>
            <select
              id="auto-best-platform"
              value={bestTimePlatform}
              onChange={(e) => setBestTimePlatform(e.target.value as PlatformId)}
              className="w-full px-3 py-2 rounded-md text-xs border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            >
              {PLATFORM_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 4 Configurable Automation Rules */}
      <section className="grid md:grid-cols-2 gap-4">
        {rules.map((rule) => {
          const isRunning = runningRuleId === rule.id;
          return (
            <article
              key={rule.id}
              className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold">{rule.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {rule.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={`Toggle ${rule.name}`}
                    onClick={() => void onToggleRule(rule.id, !rule.enabled)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      rule.enabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-[#2A303E]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        rule.enabled ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-[#222631] text-xs">
                  <div>
                    <span className="text-slate-400">Trigger:</span>{' '}
                    <span className="text-slate-700 dark:text-slate-300">{rule.trigger}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Preferred window:</span>{' '}
                    <span className="font-mono-tabular text-slate-700 dark:text-slate-300">{rule.preferredHour}</span>
                  </div>
                  <div className="col-span-2 text-slate-500 dark:text-slate-400">
                    {rule.configSummary}
                  </div>
                </div>

                {rule.lastError && (
                  <div className="flex items-start gap-1.5 text-xs text-red-500">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{rule.lastError}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-[#222631]">
                <div className="text-[11px] font-mono-tabular text-slate-400">
                  {rule.runs} runs
                  {rule.lastExecutedAt
                    ? ` · Last: ${formatReadableDateTime(rule.lastExecutedAt, timezone)}`
                    : ' · Never run'}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openConfigModal(rule)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Configure</span>
                  </button>
                  <button
                    type="button"
                    disabled={!rule.enabled || isRunning}
                    onClick={() => void handleRunRule(rule)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isRunning ? 'Running...' : 'Run Now'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Review Drawer / Panels for Automation Outputs */}
      {repurposePreview.length > 0 && (
        <section className="rounded-lg border border-indigo-500/40 bg-white dark:bg-[#111318] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold">Review Repurposed Drafts</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect each channel adaptation before saving to your Pending Review queue.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRepurposePreview([])}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {repurposePreview.map((item, idx) => (
              <div
                key={`${item.platform}-${idx}`}
                className="rounded-md border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) =>
                        setRepurposePreview((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, selected: e.target.checked } : row
                          )
                        )
                      }
                    />
                    <span>{PLATFORMS[item.platform].label}: {item.title}</span>
                  </label>
                  <span className="text-xs font-mono-tabular text-slate-400">
                    {item.charCount}/{item.charLimit}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {item.content}
                </p>
                {item.hashtags.length > 0 && (
                  <div className="text-[11px] font-mono text-indigo-500">
                    {item.hashtags.join(' ')}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRepurposePreview([])}
              className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631]"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmRepurposed()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Selected for Review</span>
            </button>
          </div>
        </section>
      )}

      {hashtagPreview && (
        <section className="rounded-lg border border-indigo-500/40 bg-white dark:bg-[#111318] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold">
                Review AI Hashtag Suggestions for "{hashtagPreview.post.title}"
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select hashtags to merge into this post record.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHashtagPreview(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {hashtagPreview.suggestions.map((item, idx) => (
              <label
                key={item.tag}
                className="flex items-start gap-2.5 p-3 rounded-md border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={item.selected}
                  onChange={(e) =>
                    setHashtagPreview((prev) =>
                      prev
                        ? {
                            ...prev,
                            suggestions: prev.suggestions.map((s, i) =>
                              i === idx ? { ...s, selected: e.target.checked } : s
                            )
                          }
                        : null
                    )
                  }
                  className="mt-0.5"
                />
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {item.tag}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.rationale}
                  </div>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setHashtagPreview(null)}
              className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmHashtags()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apply Selected Hashtags</span>
            </button>
          </div>
        </section>
      )}

      {queuePreview && (
        <section className="rounded-lg border border-indigo-500/40 bg-white dark:bg-[#111318] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold">Content Queue Assistant Proposals</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{queuePreview.note}</p>
            </div>
            <button
              type="button"
              onClick={() => setQueuePreview(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-[#222631]">
            {queuePreview.recommendations.map((rec) => {
              const post = posts.find((p) => p.id === rec.postId);
              if (!post) return null;
              return (
                <div key={rec.postId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold">{rec.title}</div>
                    <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                      {PLATFORMS[rec.platform].label} · Suggested slot: {formatReadableDateTime(rec.suggestedAt, timezone)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onApplyQueueSlot(post, rec.suggestedAt);
                      setQueuePreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              recommendations: prev.recommendations.filter((r) => r.postId !== rec.postId)
                            }
                          : null
                      );
                    }}
                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    Approve &amp; Schedule
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {bestTimePreview && (
        <section className="rounded-lg border border-amber-500/40 bg-white dark:bg-[#111318] p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-sm font-semibold">
                  {bestTimePreview.platformLabel} Posting Windows (Estimated)
                </h3>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                  {bestTimePreview.disclaimer}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBestTimePreview(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200 dark:border-[#222631]">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Suggested Days:</span>{' '}
              <span className="font-medium">{bestTimePreview.recommendedDays.join(', ')}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Suggested Hours ({timezone}):</span>{' '}
              <span className="font-mono-tabular font-medium">
                {bestTimePreview.recommendedHours.join(' · ')}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Persisted Execution History Table */}
      <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222631]">
          <h2 className="font-display text-sm font-semibold">Automation Execution History</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Persisted run records with idempotency keys and status outcomes
          </p>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No automation runs recorded yet. Trigger any enabled rule above to inspect execution logs.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#222631] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0E1015]">
                  <th className="py-2.5 px-5">Rule</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Summary</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#222631]">
                {logs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-5 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {log.ruleName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          log.status === 'success'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : log.status === 'failed'
                            ? 'text-red-500'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-md">
                      <div>{log.summary}</div>
                      {log.errorMessage && (
                        <div className="text-red-500 mt-0.5">{log.errorMessage}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-slate-500 dark:text-slate-400">
                      {log.itemsAffected}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-tabular text-slate-400 whitespace-nowrap">
                      {log.createdAt ? formatReadableDateTime(log.createdAt, timezone) : 'Just now'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Rule Config Modal */}
      {editingRule && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rule-config-heading"
        >
          <form
            onSubmit={(e) => void handleSaveConfig(e)}
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#222631]">
              <h3 id="rule-config-heading" className="font-display text-base font-semibold">
                Configure {editingRule.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Target Platforms
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PLATFORM_LIST.map((p) => {
                    const checked = configPlatforms.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setConfigPlatforms((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                        <span>{p.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="rule-pref-hour" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Preferred Scheduling Hour (HH:MM)
                </label>
                <input
                  id="rule-pref-hour"
                  type="time"
                  value={configHour}
                  onChange={(e) => setConfigHour(e.target.value)}
                  className="w-full px-3 py-2 rounded-md text-sm font-mono-tabular border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
                />
              </div>

              <div>
                <label htmlFor="rule-summary" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Configuration Summary Note
                </label>
                <input
                  id="rule-summary"
                  type="text"
                  maxLength={300}
                  value={configSummary}
                  onChange={(e) => setConfigSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#222631]">
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="px-3.5 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Save Rule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
