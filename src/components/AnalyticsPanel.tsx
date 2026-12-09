import React, { useMemo } from 'react';
import { Info } from 'lucide-react';
import {
  POST_STATUS_META,
  type ActivityLogRecord,
  type AutomationRuleRecord,
  type PostRecord,
  type PostStatus,
  type ScheduledJobRecord
} from '../types/domain';
import { toDateKeyInTimezone } from '../utils/dateUtils';
import { deriveWorkspaceMetrics } from '../utils/postValidation';

interface AnalyticsPanelProps {
  posts: PostRecord[];
  jobs: ScheduledJobRecord[];
  rules: AutomationRuleRecord[];
  activityLogs: ActivityLogRecord[];
  timezone: string;
}

export default function AnalyticsPanel({
  posts,
  jobs,
  rules,
  activityLogs,
  timezone
}: AnalyticsPanelProps) {
  const metrics = useMemo(
    () => deriveWorkspaceMetrics(posts, rules, activityLogs),
    [posts, rules, activityLogs]
  );

  const attemptTotal = metrics.publishedPosts + metrics.failedPosts;
  const successRate =
    attemptTotal > 0 ? Math.round((metrics.publishedPosts / attemptTotal) * 100) : null;
  const aiShare =
    metrics.totalPosts > 0 ? Math.round((metrics.aiGeneratedPosts / metrics.totalPosts) * 100) : 0;

  const statusBreakdown = useMemo(() => {
    const statuses = Object.keys(POST_STATUS_META) as PostStatus[];
    return statuses.map((st) => {
      const count = posts.filter((p) => p.status === st).length;
      const pct = posts.length > 0 ? Math.round((count / posts.length) * 100) : 0;
      return {
        status: st,
        label: POST_STATUS_META[st].label,
        count,
        pct
      };
    });
  }, [posts]);

  // Real 14-day window activity (posts scheduled or published per day)
  const timeline14d = useMemo(() => {
    const days: Array<{ key: string; shortLabel: string; count: number }> = [];
    const countsByDay = new Map<string, number>();

    for (const post of posts) {
      const iso = post.publishedAt || post.scheduledAt || post.createdAt || '';
      if (!iso) continue;
      const key = toDateKeyInTimezone(iso, timezone);
      if (!key) continue;
      countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    }

    const start = new Date();
    start.setDate(start.getDate() - 6);
    for (let i = 0; i < 14; i += 1) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = toDateKeyInTimezone(d, timezone);
      days.push({
        key,
        shortLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count: countsByDay.get(key) || 0
      });
    }
    return days;
  }, [posts, timezone]);

  const maxDayCount = Math.max(1, ...timeline14d.map((d) => d.count));

  const jobStats = useMemo(
    () => ({
      queued: jobs.filter((j) => j.status === 'queued' || j.status === 'retrying').length,
      completed: jobs.filter((j) => j.status === 'completed').length,
      failed: jobs.filter((j) => j.status === 'failed').length,
      cancelled: jobs.filter((j) => j.status === 'cancelled').length
    }),
    [jobs]
  );

  return (
    <div className="space-y-6">
      {/* Honest Data Scope Notice */}
      <div className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <span className="font-semibold text-slate-900 dark:text-[#F4F4F6]">Operational Metrics Scope:</span>{' '}
          Every figure below is computed directly from your persisted Firestore posts, scheduler jobs, automation runs, and activity logs. External social engagement metrics (impressions, likes, clicks, follower growth) are not fabricated and remain unavailable until official social channel analytics APIs are connected.
        </div>
      </div>

      {/* Top Operational KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#222631]">
        <div className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Publishing Success Ratio</div>
          <div className="font-mono-tabular text-2xl font-semibold">
            {successRate !== null ? `${successRate}%` : '—'}
          </div>
          <div className="text-[11px] font-mono-tabular text-slate-400">
            {metrics.publishedPosts} published / {metrics.failedPosts} failed
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">AI-Assisted Content Share</div>
          <div className="font-mono-tabular text-2xl font-semibold">{aiShare}%</div>
          <div className="text-[11px] font-mono-tabular text-slate-400">
            {metrics.aiGeneratedPosts} of {metrics.totalPosts} posts · {metrics.aiGenerationEvents} AI runs
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Scheduler Queue Jobs</div>
          <div className="font-mono-tabular text-2xl font-semibold">{jobs.length}</div>
          <div className="text-[11px] font-mono-tabular text-slate-400">
            {jobStats.queued} queued · {jobStats.completed} completed · {jobStats.failed} failed
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Automation Executions</div>
          <div className="font-mono-tabular text-2xl font-semibold">
            {metrics.totalAutomationRuns}
          </div>
          <div className="text-[11px] font-mono-tabular text-slate-400">
            {metrics.activeAutomations} of {metrics.totalAutomations} rules active
          </div>
        </div>
      </section>

      {/* 14-Day Activity Timeline */}
      <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 space-y-4">
        <div>
          <h2 className="font-display text-sm font-semibold">
            14-Day Publishing &amp; Scheduling Timeline ({timezone})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Distribution of persisted posts across the past 6 days and upcoming 7 days
          </p>
        </div>

        <div className="grid grid-cols-7 sm:grid-cols-14 gap-2 items-end h-44 pt-4">
          {timeline14d.map((day) => {
            const heightPct = day.count > 0 ? Math.max(14, Math.round((day.count / maxDayCount) * 100)) : 4;
            return (
              <div key={day.key} className="flex flex-col items-center justify-end gap-2 h-full">
                <span className="text-[10px] font-mono-tabular text-slate-400">
                  {day.count > 0 ? day.count : ''}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t transition-all ${
                      day.count > 0 ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-slate-200 dark:bg-[#1E222E]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${day.shortLabel}: ${day.count} post(s)`}
                  />
                </div>
                <span className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {day.shortLabel.split(' ')[1]}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Breakdown Tables */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold">Posts by Channel</h2>
          <div className="space-y-3">
            {metrics.channelDistribution.map((ch) => (
              <div key={ch.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{ch.label}</span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                    {ch.count} posts ({ch.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-[#1C202B] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${ch.pct}%`, backgroundColor: ch.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold">Posts by Lifecycle Status</h2>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#222631] text-slate-500 dark:text-slate-400">
                <th className="py-2 text-left font-medium">Status</th>
                <th className="py-2 text-right font-medium">Count</th>
                <th className="py-2 text-right font-medium">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#222631]">
              {statusBreakdown.map((row) => (
                <tr key={row.status}>
                  <td className="py-2.5 text-slate-700 dark:text-slate-300">{row.label}</td>
                  <td className="py-2.5 text-right font-mono-tabular font-medium">{row.count}</td>
                  <td className="py-2.5 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                    {row.pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
