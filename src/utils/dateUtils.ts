import type { PostRecord } from '../types/domain';

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney'
];

export function toDateKeyInTimezone(input: Date | string, timeZone: string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function formatTimeInTimezone(iso: string, timeZone: string): string {
  if (!iso) return '--:--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  } catch {
    return iso.slice(11, 16) || '--:--';
  }
}

export function formatReadableDateTime(iso: string, timeZone: string): string {
  if (!iso) return 'Unscheduled';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unscheduled';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function toDatetimeLocalValue(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function fromDatetimeLocalToIso(localValue: string): string {
  if (!localValue) return '';
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
}

export function buildDateTimeForDateKey(dateKey: string, hourMinute = '10:00'): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hourMinute.split(':').map(Number);
  if (!y || !m || !d) return new Date(Date.now() + 86_400_000).toISOString();
  const dt = new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 10, Number.isFinite(mm) ? mm : 0, 0, 0);
  return dt.toISOString();
}

export function isPastDate(iso: string, nowMs = Date.now()): boolean {
  if (!iso) return false;
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return true;
  return parsed < nowMs - 60_000;
}

export interface CalendarDayCell {
  date: Date;
  key: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPastDay: boolean;
}

export function getMonthGridDays(year: number, monthIndex: number, timeZone: string): CalendarDayCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstDay.getDay();
  const gridStart = new Date(year, monthIndex, 1 - startDayOfWeek);
  const todayKey = toDateKeyInTimezone(new Date(), timeZone);

  const days: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const key = toDateKeyInTimezone(d, timeZone);
    days.push({
      date: d,
      key,
      dayNumber: d.getDate(),
      isCurrentMonth: d.getMonth() === monthIndex,
      isToday: key === todayKey,
      isPastDay: key < todayKey
    });
  }
  return days;
}

export function getWeekDays(anchorDate: Date, timeZone: string): CalendarDayCell[] {
  const start = new Date(anchorDate);
  start.setDate(start.getDate() - start.getDay());
  const todayKey = toDateKeyInTimezone(new Date(), timeZone);

  const days: CalendarDayCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = toDateKeyInTimezone(d, timeZone);
    days.push({
      date: d,
      key,
      dayNumber: d.getDate(),
      isCurrentMonth: true,
      isToday: key === todayKey,
      isPastDay: key < todayKey
    });
  }
  return days;
}

/**
 * Flags scheduling conflicts when two or more active posts target the same platform
 * within 60 minutes of each other.
 */
export function detectSchedulingConflicts(posts: PostRecord[]): Set<string> {
  const active = posts
    .filter((p) => (p.status === 'scheduled' || p.status === 'pending_review') && Boolean(p.scheduledAt))
    .map((p) => ({ id: p.id, platform: p.platform, ts: Date.parse(p.scheduledAt) }))
    .filter((item) => Number.isFinite(item.ts));

  const conflicts = new Set<string>();
  const ONE_HOUR_MS = 60 * 60 * 1000;

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (
        active[i].platform === active[j].platform &&
        Math.abs(active[i].ts - active[j].ts) < ONE_HOUR_MS
      ) {
        conflicts.add(active[i].id);
        conflicts.add(active[j].id);
      }
    }
  }
  return conflicts;
}

export function buildRelativeFutureIso(dayOffset: number, hour: number, minute = 0): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + dayOffset);
  dt.setHours(hour, minute, 0, 0);
  return dt.toISOString();
}
