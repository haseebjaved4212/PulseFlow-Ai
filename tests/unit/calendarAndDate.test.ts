import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDateTimeForDateKey,
  detectSchedulingConflicts,
  getMonthGridDays,
  getWeekDays,
  isPastDate,
  toDateKeyInTimezone
} from '../../src/utils/dateUtils';
import type { PostRecord } from '../../src/types/domain';

function makeScheduledPost(id: string, platform: PostRecord['platform'], scheduledAt: string): PostRecord {
  return {
    id,
    userId: 'uid_1',
    title: `Post ${id}`,
    content: 'Content body',
    platform,
    status: 'scheduled',
    scheduledAt,
    timezone: 'UTC',
    hashtags: [],
    mediaUrls: [],
    aiGenerated: false,
    publishMode: 'none',
    externalPostId: '',
    errorMessage: '',
    publishedAt: ''
  };
}

describe('calendar & timezone date utilities', () => {
  it('generates a complete 42-day monthly grid and 7-day weekly grid', () => {
    const monthGrid = getMonthGridDays(2026, 4, 'UTC'); // May 2026
    assert.equal(monthGrid.length, 42);
    assert.equal(monthGrid.filter((d) => d.isCurrentMonth).length, 31);

    const weekGrid = getWeekDays(new Date('2026-05-13T12:00:00.000Z'), 'UTC');
    assert.equal(weekGrid.length, 7);
    assert.equal(weekGrid[0].date.getDay(), 0); // Sunday start
    assert.equal(weekGrid[6].date.getDay(), 6); // Saturday end
  });

  it('produces consistent YYYY-MM-DD date keys across timezones', () => {
    // 2026-06-10 02:30 UTC is still 2026-06-09 in America/Los_Angeles (UTC-7)
    const iso = '2026-06-10T02:30:00.000Z';
    assert.equal(toDateKeyInTimezone(iso, 'UTC'), '2026-06-10');
    assert.equal(toDateKeyInTimezone(iso, 'America/Los_Angeles'), '2026-06-09');
  });

  it('flags same-platform scheduling conflicts within 60 minutes without flagging cross-platform posts', () => {
    const posts = [
      makeScheduledPost('p1', 'linkedin', '2027-07-01T10:00:00.000Z'),
      makeScheduledPost('p2', 'linkedin', '2027-07-01T10:45:00.000Z'), // Conflict with p1
      makeScheduledPost('p3', 'x', '2027-07-01T10:15:00.000Z'), // Different platform -> OK
      makeScheduledPost('p4', 'linkedin', '2027-07-01T12:30:00.000Z') // > 60 min later -> OK
    ];

    const conflicts = detectSchedulingConflicts(posts);
    assert.equal(conflicts.has('p1'), true);
    assert.equal(conflicts.has('p2'), true);
    assert.equal(conflicts.has('p3'), false);
    assert.equal(conflicts.has('p4'), false);
  });

  it('correctly classifies past vs future ISO dates and builds dateKey ISO values', () => {
    const now = Date.parse('2026-06-01T12:00:00.000Z');
    assert.equal(isPastDate('2026-06-01T11:50:00.000Z', now), true);
    assert.equal(isPastDate('2026-06-01T12:05:00.000Z', now), false);

    const built = buildDateTimeForDateKey('2027-08-15', '14:30');
    assert.ok(Number.isFinite(Date.parse(built)));
  });
});
