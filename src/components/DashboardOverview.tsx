import React from 'react';
import {
  ArrowRight,
  Calendar,
  FileEdit,
  Plus,
  Send,
  Sparkles
} from 'lucide-react';
import {
  PLATFORMS,
  POST_STATUS_META,
  type ActivityLogRecord,
  type AutomationRuleRecord,
  type PostRecord
} from '../types/domain';
import { formatReadableDateTime } from '../utils/dateUtils';
import { deriveWorkspaceMetrics } from '../utils/postValidation';
import type { NavTab } from './Sidebar';

interface DashboardOverviewProps {
  posts: PostRecord[];
  rules: AutomationRuleRecord[];
  activityLogs: ActivityLogRecord[];
  timezone: string;
  loading: boolean;
  onNavigate: (tab: NavTab, filter?: string) => void;
  onCreatePost: () => void;
  onEditPost: (post: PostRecord) => void;
  onPublishNow: (post: PostRecord) => Promise<void>;
}

const STATUS_TEXT_CLASS: Record<string, string> = {
  neutral: 'text-slate-500 dark:text-slate-400',
  info: 'text-indigo-600 dark:text-indigo-400',
  warning: 'text-amber-600 dark:text-amber-400',
  success: 'text-emerald-600 dark:text-emerald-400',
  danger: 'text-red-600 dark:text-red-400'
};

export default function DashboardOverview({
  posts,
  rules,
  activityLogs,
  timezone,
  loading,
  onNavigate,
  onCreatePost,
  onEditPost,
  onPublishNow
}: DashboardOverviewProps) {
  const metrics = deriveWorkspaceMetrics(posts, rules, activityLogs);

  const upcomingPosts = posts
    .filter((p) => p.status === 'scheduled' || p.status === 'pending_review')
    .sort((a, b) => Date.parse(a.scheduledAt || '') - Date.parse(b.scheduledAt || ''));

  const kpiItems = [
    { label: 'Total Posts', value: metrics.totalPosts },
    { label: 'Scheduled', value: metrics.scheduledPosts },
    { label: 'Published', value: metrics.publishedPosts },
    { label: 'Drafts', value: metrics.draftPosts },
    { label: 'Failed', value: metrics.failedPosts },
    { label: 'AI-Generated', value: metrics.aiGeneratedPosts },
    { label: 'Active Automations', value: `${metrics.activeAutomations}/${metrics.totalAutomations}` }
  ];

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] animate-pulse"
            />
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Real derived KPI strip */}
      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#222631] overflow-hidden"
      >
        {kpiItems.map((item) => (
          <div key={item.label} className="p-4 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </span>
            <span className="font-mono-tabular text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F4F4F6]">
              {item.value}
            </span>
          </div>
        ))}
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={onCreatePost}
          className="p-4 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] hover:border-indigo-500/60 text-left flex items-center justify-between gap-3 transition-colors"
        >
          <div className="space-y-0.5">
            <div className="text-sm font-semibold">Create Post</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Draft or schedule now</div>
          </div>
          <Plus className="w-4 h-4 text-indigo-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai-studio')}
          className="p-4 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] hover:border-indigo-500/60 text-left flex items-center justify-between gap-3 transition-colors"
        >
          <div className="space-y-0.5">
            <div className="text-sm font-semibold">Generate AI Content</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">3 Gemini variations</div>
          </div>
          <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="p-4 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] hover:border-indigo-500/60 text-left flex items-center justify-between gap-3 transition-colors"
        >
          <div className="space-y-0.5">
            <div className="text-sm font-semibold">Open Publishing Calendar</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Weekly &amp; monthly grid</div>
          </div>
          <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('queue', 'drafts')}
          className="p-4 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] hover:border-indigo-500/60 text-left flex items-center justify-between gap-3 transition-colors"
        >
          <div className="space-y-0.5">
            <div className="text-sm font-semibold">Review Drafts</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {metrics.draftPosts + metrics.pendingReviewPosts} waiting review
            </div>
          </div>
          <FileEdit className="w-4 h-4 text-indigo-500 shrink-0" />
        </button>
      </section>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Upcoming Scheduled Posts */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222631] flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold">Upcoming Posts</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scheduled and pending-review records in <span className="font-mono-tabular">{timezone}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('queue')}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              <span>View queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingPosts.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No upcoming posts are scheduled yet.
              </p>
              <button
                type="button"
                onClick={onCreatePost}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule your first post</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#222631]">
              {upcomingPosts.slice(0, 6).map((post) => {
                const platform = PLATFORMS[post.platform];
                const stMeta = POST_STATUS_META[post.status];
                return (
                  <div
                    key={post.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#151821] transition-colors"
                  >
                    <div className="min-w-0 space-y-1 flex-1">
                      <button
                        type="button"
                        onClick={() => onEditPost(post)}
                        className="text-left text-sm font-semibold text-slate-900 dark:text-[#F4F4F6] hover:text-indigo-500 transition-colors truncate block max-w-full"
                      >
                        {post.title}
                      </button>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                        {post.content}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {platform.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <time className="font-mono-tabular">
                          {formatReadableDateTime(post.scheduledAt, timezone)}
                        </time>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${STATUS_TEXT_CLASS[stMeta.tone]}`}>
                          {stMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditPost(post)}
                        className="px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1C202B]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onPublishNow(post)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publish</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Channel Distribution + Activity Feed */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold">Channel Distribution</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Derived from {metrics.totalPosts} persisted workspace posts
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Analytics
              </button>
            </div>

            <div className="space-y-3">
              {metrics.channelDistribution.map((ch) => (
                <div key={ch.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{ch.label}</span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {ch.count} ({ch.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#1C202B] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${ch.pct}%`, backgroundColor: ch.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222631]">
              <h2 className="font-display text-sm font-semibold">Activity Feed</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time audit trail of publishing, AI, and automation events
              </p>
            </div>

            {activityLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No activity recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#222631] max-h-80 overflow-y-auto">
                {activityLogs.slice(0, 12).map((entry) => (
                  <div key={entry.id} className="px-5 py-3 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {entry.title}
                      </span>
                      <time className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                        {entry.createdAt ? formatReadableDateTime(entry.createdAt, timezone) : 'Just now'}
                      </time>
                    </div>
                    {entry.detail && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {entry.detail}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
