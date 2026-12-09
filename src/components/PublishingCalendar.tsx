import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Plus
} from 'lucide-react';
import { PLATFORMS, POST_STATUS_META, type PostRecord } from '../types/domain';
import {
  detectSchedulingConflicts,
  formatTimeInTimezone,
  getMonthGridDays,
  getWeekDays,
  toDateKeyInTimezone
} from '../utils/dateUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface PublishingCalendarProps {
  posts: PostRecord[];
  timezone: string;
  onCreateForDate: (dateKey: string) => void;
  onEditPost: (post: PostRecord) => void;
  onReschedulePost: (post: PostRecord, newDateKey: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function PublishingCalendar({
  posts,
  timezone,
  onCreateForDate,
  onEditPost,
  onReschedulePost,
  onNotify
}: PublishingCalendarProps) {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [draggedPostId, setDraggedPostId] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  const conflictIds = useMemo(() => detectSchedulingConflicts(posts), [posts]);

  const postsByDate = useMemo(() => {
    const map: Record<string, PostRecord[]> = {};
    for (const post of posts) {
      const refIso = post.scheduledAt || post.publishedAt;
      if (!refIso) continue;
      const key = toDateKeyInTimezone(refIso, timezone);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(post);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => Date.parse(a.scheduledAt || a.publishedAt || '') - Date.parse(b.scheduledAt || b.publishedAt || ''));
    }
    return map;
  }, [posts, timezone]);

  const monthDays = useMemo(
    () => getMonthGridDays(anchorDate.getFullYear(), anchorDate.getMonth(), timezone),
    [anchorDate, timezone]
  );
  const weekDays = useMemo(() => getWeekDays(anchorDate, timezone), [anchorDate, timezone]);

  const handleStep = (direction: -1 | 1) => {
    const next = new Date(anchorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + direction);
    } else {
      next.setDate(next.getDate() + direction * 7);
    }
    setAnchorDate(next);
  };

  const handleDropOnDay = async (e: React.DragEvent, dateKey: string, isPastDay: boolean) => {
    e.preventDefault();
    const postId = e.dataTransfer.getData('text/plain') || draggedPostId;
    setDraggedPostId(null);
    setDragOverKey(null);
    if (!postId) return;

    const target = posts.find((p) => p.id === postId);
    if (!target) return;

    if (target.status === 'published') {
      onNotify('Published posts cannot be rescheduled. Duplicate the post instead.', 'error');
      return;
    }
    if (isPastDay) {
      onNotify('Cannot reschedule a post onto a past date.', 'error');
      return;
    }

    await onReschedulePost(target, dateKey);
  };

  const handleCellCreate = (dateKey: string, isPastDay: boolean) => {
    if (isPastDay) {
      onNotify('Select today or a future date to schedule a new post.', 'error');
      return;
    }
    onCreateForDate(dateKey);
  };

  const headerLabel =
    viewMode === 'month'
      ? anchorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `${weekDays[0].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekDays[6].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-4 sm:p-6 space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label={`Previous ${viewMode}`}
            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(new Date())}
            className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label={`Next ${viewMode}`}
            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <h2 className="font-display text-base font-semibold ml-2">{headerLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {conflictIds.size > 0 && (
            <div className="inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{conflictIds.size} posts with same-platform hour conflict</span>
            </div>
          )}

          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {timezone}
          </span>

          <div
            className="inline-flex p-0.5 rounded-md border border-slate-200 dark:border-[#222631] bg-slate-100 dark:bg-[#09090B]"
            role="tablist"
            aria-label="Calendar view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                viewMode === 'week'
                  ? 'bg-white dark:bg-[#1B1F2A] text-slate-900 dark:text-[#F4F4F6]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'month'}
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                viewMode === 'month'
                  ? 'bg-white dark:bg-[#1B1F2A] text-slate-900 dark:text-[#F4F4F6]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'month' ? (
        <div className="overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 border-t border-l border-slate-200 dark:border-[#222631]">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="px-2.5 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 border-r border-b border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#0E1015]"
                >
                  {day}
                </div>
              ))}

              {monthDays.map((day) => {
                const dayPosts = postsByDate[day.key] || [];
                const isDragOver = dragOverKey === day.key;

                return (
                  <div
                    key={day.key}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverKey(day.key);
                    }}
                    onDragLeave={() => setDragOverKey(null)}
                    onDrop={(e) => void handleDropOnDay(e, day.key, day.isPastDay)}
                    className={`min-h-[118px] p-2 border-r border-b border-slate-200 dark:border-[#222631] flex flex-col gap-1.5 transition-colors ${
                      !day.isCurrentMonth
                        ? 'bg-slate-50/70 dark:bg-[#0B0C10] text-slate-400 dark:text-slate-600'
                        : 'bg-white dark:bg-[#111318]'
                    } ${day.isToday ? 'ring-1 ring-inset ring-indigo-500' : ''} ${
                      isDragOver ? 'bg-indigo-50 dark:bg-indigo-500/10' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-mono-tabular ${
                          day.isToday
                            ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {day.dayNumber}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {dayPosts.length > 0 && (
                          <span className="text-[11px] font-mono-tabular text-slate-400">
                            {dayPosts.length}
                          </span>
                        )}
                        {!day.isPastDay && (
                          <button
                            type="button"
                            onClick={() => handleCellCreate(day.key, day.isPastDay)}
                            aria-label={`Create post on ${day.key}`}
                            className="w-5 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-indigo-600 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1 flex-1">
                      {dayPosts.map((post) => {
                        const platform = PLATFORMS[post.platform];
                        const hasConflict = conflictIds.has(post.id);
                        return (
                          <button
                            key={post.id}
                            type="button"
                            draggable={post.status !== 'published'}
                            onDragStart={(e) => {
                              setDraggedPostId(post.id);
                              e.dataTransfer.setData('text/plain', post.id);
                            }}
                            onDragEnd={() => {
                              setDraggedPostId(null);
                              setDragOverKey(null);
                            }}
                            onClick={() => onEditPost(post)}
                            title={`${platform.label} · ${formatTimeInTimezone(post.scheduledAt || post.publishedAt, timezone)} · ${post.title}`}
                            className={`w-full px-2 py-1 rounded text-left text-[11px] border transition-colors truncate flex items-center gap-1.5 ${
                              hasConflict
                                ? 'border-amber-500/70 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200'
                                : 'border-slate-200 dark:border-[#252A36] bg-slate-50 dark:bg-[#171A21] text-slate-800 dark:text-slate-200 hover:border-indigo-500/60'
                            }`}
                          >
                            <span className="font-mono-tabular text-[10px] font-semibold shrink-0" style={{ color: platform.color }}>
                              {platform.shortLabel}
                            </span>
                            <span className="font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                              {formatTimeInTimezone(post.scheduledAt || post.publishedAt, timezone)}
                            </span>
                            <span className="truncate">{post.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const dayPosts = postsByDate[day.key] || [];
            const isDragOver = dragOverKey === day.key;

            return (
              <div
                key={day.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverKey(day.key);
                }}
                onDragLeave={() => setDragOverKey(null)}
                onDrop={(e) => void handleDropOnDay(e, day.key, day.isPastDay)}
                className={`min-h-[340px] rounded-md border flex flex-col transition-colors ${
                  day.isToday
                    ? 'border-indigo-500 bg-white dark:bg-[#111318]'
                    : 'border-slate-200 dark:border-[#222631] bg-slate-50/40 dark:bg-[#0E1015]'
                } ${isDragOver ? 'bg-indigo-50 dark:bg-indigo-500/10' : ''}`}
              >
                <div className="px-3 py-2.5 border-b border-slate-200 dark:border-[#222631] flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {WEEKDAYS[day.date.getDay()]}
                    </div>
                    <div className="font-display text-sm font-semibold">
                      {day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-400">
                    {dayPosts.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2 flex-1 flex flex-col">
                  {dayPosts.map((post) => {
                    const platform = PLATFORMS[post.platform];
                    const st = POST_STATUS_META[post.status];
                    const hasConflict = conflictIds.has(post.id);
                    return (
                      <button
                        key={post.id}
                        type="button"
                        draggable={post.status !== 'published'}
                        onDragStart={(e) => {
                          setDraggedPostId(post.id);
                          e.dataTransfer.setData('text/plain', post.id);
                        }}
                        onDragEnd={() => {
                          setDraggedPostId(null);
                          setDragOverKey(null);
                        }}
                        onClick={() => onEditPost(post)}
                        className={`w-full p-2.5 rounded-md border text-left space-y-1 transition-colors ${
                          hasConflict
                            ? 'border-amber-500/70 bg-amber-50 dark:bg-amber-500/10'
                            : 'border-slate-200 dark:border-[#252A36] bg-white dark:bg-[#151821] hover:border-indigo-500/60'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold" style={{ color: platform.color }}>
                            {platform.label}
                          </span>
                          <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                            {formatTimeInTimezone(post.scheduledAt || post.publishedAt, timezone)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-[#F4F4F6] line-clamp-1">
                          {post.title}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {post.content}
                        </p>
                        <div className="text-[10px] text-slate-400">
                          {st.label}
                          {hasConflict ? ' · Conflict' : ''}
                        </div>
                      </button>
                    );
                  })}

                  {!day.isPastDay && (
                    <button
                      type="button"
                      onClick={() => handleCellCreate(day.key, day.isPastDay)}
                      className="mt-auto w-full py-2 rounded-md border border-dashed border-slate-300 dark:border-[#2A303E] text-xs text-slate-500 dark:text-slate-400 hover:border-indigo-500 hover:text-indigo-500 transition-colors"
                    >
                      + Schedule post
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
