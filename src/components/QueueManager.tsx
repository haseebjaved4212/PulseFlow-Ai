import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Ban,
  Copy,
  Download,
  Edit3,
  Eye,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X
} from 'lucide-react';
import {
  PLATFORM_LIST,
  PLATFORMS,
  POST_STATUS_META,
  type PlatformId,
  type PostRecord,
  type PostStatus,
  type ScheduledJobRecord
} from '../types/domain';
import { formatReadableDateTime } from '../utils/dateUtils';
import {
  downloadPostsCsv,
  filterAndSortPosts,
  type QueueTab
} from '../utils/postValidation';

interface QueueManagerProps {
  posts: PostRecord[];
  jobs: ScheduledJobRecord[];
  timezone: string;
  initialTab?: QueueTab;
  onEditPost: (post: PostRecord) => void;
  onDuplicatePost: (post: PostRecord) => Promise<void>;
  onCancelSchedule: (post: PostRecord) => void;
  onRetryFailed: (post: PostRecord) => Promise<void>;
  onPublishNow: (post: PostRecord) => Promise<void>;
  onDeletePost: (post: PostRecord) => void;
  onSyncDueJobs: () => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const STATUS_TEXT_CLASS: Record<string, string> = {
  neutral: 'text-slate-500 dark:text-slate-400',
  info: 'text-indigo-600 dark:text-indigo-400',
  warning: 'text-amber-600 dark:text-amber-400',
  success: 'text-emerald-600 dark:text-emerald-400',
  danger: 'text-red-600 dark:text-red-400'
};

export default function QueueManager({
  posts,
  jobs,
  timezone,
  initialTab = 'all',
  onEditPost,
  onDuplicatePost,
  onCancelSchedule,
  onRetryFailed,
  onPublishNow,
  onDeletePost,
  onSyncDueJobs,
  onNotify
}: QueueManagerProps) {
  const [activeTab, setActiveTab] = useState<QueueTab>(initialTab);
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<PlatformId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<PostStatus | 'all'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedPost, setSelectedPost] = useState<PostRecord | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  const tabCounts = useMemo(
    () => ({
      all: posts.length,
      upcoming: posts.filter((p) => p.status === 'scheduled' || p.status === 'publishing').length,
      pending: posts.filter((p) => p.status === 'pending_review').length,
      drafts: posts.filter((p) => p.status === 'draft').length,
      published: posts.filter((p) => p.status === 'published').length,
      failed: posts.filter((p) => p.status === 'failed' || p.status === 'cancelled').length
    }),
    [posts]
  );

  const filteredPosts = useMemo(
    () =>
      filterAndSortPosts(posts, {
        tab: activeTab,
        search,
        platform: platformFilter,
        status: statusFilter,
        sortOrder
      }),
    [posts, activeTab, search, platformFilter, statusFilter, sortOrder]
  );

  const latestJobByPostId = useMemo(() => {
    const map = new Map<string, ScheduledJobRecord>();
    for (const job of jobs) {
      const existing = map.get(job.postId);
      if (!existing || Date.parse(job.updatedAt || '') > Date.parse(existing.updatedAt || '')) {
        map.set(job.postId, job);
      }
    }
    return map;
  }, [jobs]);

  const tabs: Array<{ id: QueueTab; label: string; count: number }> = [
    { id: 'all', label: 'All Posts', count: tabCounts.all },
    { id: 'upcoming', label: 'Upcoming', count: tabCounts.upcoming },
    { id: 'pending', label: 'Pending Review', count: tabCounts.pending },
    { id: 'drafts', label: 'Drafts', count: tabCounts.drafts },
    { id: 'published', label: 'Published', count: tabCounts.published },
    { id: 'failed', label: 'Failed / Cancelled', count: tabCounts.failed }
  ];

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncDueJobs();
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = () => {
    if (filteredPosts.length === 0) {
      onNotify('No posts match the current filters to export.', 'info');
      return;
    }
    downloadPostsCsv(filteredPosts);
    onNotify(`Exported ${filteredPosts.length} post records to CSV.`, 'success');
  };

  const runPostAction = async (postId: string, fn: () => Promise<void>) => {
    setBusyPostId(postId);
    try {
      await fn();
    } finally {
      setBusyPostId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Queue Tabs + Actions */}
      <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318]">
        <div className="px-4 sm:px-5 pt-3 border-b border-slate-200 dark:border-[#222631] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Queue filter tabs">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-[#F4F4F6]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono-tabular text-[11px] text-slate-400">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pb-2.5">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Running Worker...' : 'Run Due Jobs'}</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="p-4 sm:px-5 border-b border-slate-200 dark:border-[#222631] grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search posts by title, content, or hashtag"
              placeholder="Search title, copy, or #hashtag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-md text-xs sm:text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filter by platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as PlatformId | 'all')}
              className="w-full px-3 py-2 rounded-md text-xs sm:text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            >
              <option value="all">All Platforms</option>
              {PLATFORM_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as PostStatus | 'all')}
              className="w-full px-3 py-2 rounded-md text-xs sm:text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(POST_STATUS_META) as PostStatus[]).map((st) => (
                <option key={st} value={st}>
                  {POST_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="w-full h-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{sortOrder === 'asc' ? 'Earliest first' : 'Latest first'}</span>
            </button>
          </div>
        </div>

        {/* Queue Table */}
        {filteredPosts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No posts match the current queue filters.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust your tab, platform, or search query, or create a new post from the header.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#222631] text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0E1015]">
                  <th className="py-3 px-4 sm:px-5">Post</th>
                  <th className="py-3 px-3">Channel</th>
                  <th className="py-3 px-3">Schedule ({timezone})</th>
                  <th className="py-3 px-3">Status &amp; Job</th>
                  <th className="py-3 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#222631] text-sm">
                {filteredPosts.map((post) => {
                  const platform = PLATFORMS[post.platform];
                  const statusMeta = POST_STATUS_META[post.status];
                  const linkedJob = latestJobByPostId.get(post.id);
                  const isBusy = busyPostId === post.id;

                  return (
                    <tr
                      key={post.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#151821] transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 sm:px-5 max-w-md">
                        <button
                          type="button"
                          onClick={() => setSelectedPost(post)}
                          className="text-left font-semibold text-slate-900 dark:text-[#F4F4F6] hover:text-indigo-500 transition-colors line-clamp-1"
                        >
                          {post.title}
                        </button>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {post.content}
                        </p>
                        {post.errorMessage && (
                          <p className="text-[11px] text-red-500 mt-1 line-clamp-1">
                            Error: {post.errorMessage}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {platform.label}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                          {post.content.length}/{platform.charLimit} chars
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-xs font-mono-tabular text-slate-800 dark:text-slate-200">
                          {post.status === 'published' && post.publishedAt
                            ? formatReadableDateTime(post.publishedAt, timezone)
                            : formatReadableDateTime(post.scheduledAt, timezone)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {post.aiGenerated ? 'AI-assisted' : 'Manual'}
                          {post.publishMode !== 'none'
                            ? ` · ${post.publishMode === 'live' ? 'Live API' : 'Demo Mode'}`
                            : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className={`text-xs font-semibold ${STATUS_TEXT_CLASS[statusMeta.tone]}`}>
                          {statusMeta.label}
                        </div>
                        {linkedJob && (
                          <div className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                            Job: {linkedJob.status} ({linkedJob.attempts}/{linkedJob.maxAttempts})
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedPost(post)}
                            aria-label={`Inspect ${post.title}`}
                            title="Inspect details"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1E222E]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {post.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => onEditPost(post)}
                              aria-label={`Edit ${post.title}`}
                              title="Edit post"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1E222E]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runPostAction(post.id, () => onDuplicatePost(post))}
                            aria-label={`Duplicate ${post.title}`}
                            title="Duplicate as draft"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1E222E]"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {post.status === 'scheduled' && (
                            <button
                              type="button"
                              onClick={() => onCancelSchedule(post)}
                              aria-label={`Cancel schedule for ${post.title}`}
                              title="Cancel schedule"
                              className="p-1.5 rounded-md text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {post.status === 'failed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void runPostAction(post.id, () => onRetryFailed(post))}
                              aria-label={`Retry failed post ${post.title}`}
                              title="Retry failed post"
                              className="p-1.5 rounded-md text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {post.status !== 'published' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void runPostAction(post.id, () => onPublishNow(post))}
                              aria-label={`Publish ${post.title} now`}
                              title="Publish now"
                              className="p-1.5 rounded-md text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeletePost(post)}
                            aria-label={`Delete ${post.title}`}
                            title="Delete post"
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Post Detail Drawer */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="queue-drawer-title"
        >
          <div className="w-full max-w-lg h-full bg-white dark:bg-[#111318] border-l border-slate-200 dark:border-[#222631] p-6 overflow-y-auto flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#222631]">
              <div className="min-w-0">
                <h2 id="queue-drawer-title" className="font-display text-lg font-semibold truncate">
                  {selectedPost.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {PLATFORMS[selectedPost.platform].label} · {POST_STATUS_META[selectedPost.status].label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                aria-label="Close post details"
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 flex-1 text-sm">
              <div className="rounded-md border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] p-4 whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                {selectedPost.content}
              </div>

              {selectedPost.hashtags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Hashtags</div>
                  <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                    {selectedPost.hashtags.join(' ')}
                  </div>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200 dark:border-[#222631]">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Scheduled For</dt>
                  <dd className="font-mono-tabular font-medium mt-0.5">
                    {formatReadableDateTime(selectedPost.scheduledAt, timezone)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Publish Mode</dt>
                  <dd className="font-medium mt-0.5">
                    {selectedPost.publishMode === 'live'
                      ? 'Live Platform API'
                      : selectedPost.publishMode === 'demo'
                      ? 'Demo Publishing Mode'
                      : 'Not published'}
                  </dd>
                </div>
                {selectedPost.externalPostId && (
                  <div className="col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">External / Demo Reference ID</dt>
                    <dd className="font-mono text-[11px] mt-0.5 break-all">
                      {selectedPost.externalPostId}
                    </dd>
                  </div>
                )}
                {selectedPost.errorMessage && (
                  <div className="col-span-2">
                    <dt className="text-red-500 font-medium">Error Details</dt>
                    <dd className="text-red-500 mt-0.5">{selectedPost.errorMessage}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-[#222631]">
              {selectedPost.status !== 'published' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPost;
                    setSelectedPost(null);
                    onEditPost(target);
                  }}
                  className="px-3.5 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
                >
                  Edit Post
                </button>
              )}
              {selectedPost.status !== 'published' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPost;
                    setSelectedPost(null);
                    void onPublishNow(target);
                  }}
                  className="px-3.5 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  Publish Now
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
