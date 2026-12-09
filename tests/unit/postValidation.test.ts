import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPostsCsv,
  deriveWorkspaceMetrics,
  filterAndSortPosts,
  isSafeHttpUrl,
  validatePostInput
} from '../../src/utils/postValidation';
import type { ActivityLogRecord, AutomationRuleRecord, PostRecord } from '../../src/types/domain';

function makePost(overrides: Partial<PostRecord> = {}): PostRecord {
  return {
    id: 'post_1',
    userId: 'uid_1',
    title: 'Q2 Editorial Plan',
    content: 'Structured editorial cadence improves consistency.',
    platform: 'linkedin',
    status: 'scheduled',
    scheduledAt: '2027-06-15T10:00:00.000Z',
    timezone: 'UTC',
    hashtags: ['#ContentOps'],
    mediaUrls: [],
    aiGenerated: true,
    publishMode: 'none',
    externalPostId: '',
    errorMessage: '',
    publishedAt: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

describe('postValidation & queue helpers', () => {
  it('rejects empty title, empty content, past schedule date, and unsafe URLs', () => {
    const now = Date.parse('2026-05-01T12:00:00.000Z');
    const result = validatePostInput(
      {
        title: '   ',
        content: '',
        platform: 'x',
        status: 'scheduled',
        scheduledAt: '2026-04-01T10:00:00.000Z',
        mediaUrls: ['javascript:alert(1)']
      },
      now
    );

    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('title')));
    assert.ok(result.errors.some((e) => e.includes('content')));
    assert.ok(result.errors.some((e) => e.includes('future')));
    assert.ok(result.errors.some((e) => e.includes('Invalid media URL')));
  });

  it('enforces strict platform character limits (e.g., X 280 chars)', () => {
    const now = Date.parse('2026-05-01T12:00:00.000Z');
    const result = validatePostInput(
      {
        title: 'Long X post',
        content: 'a'.repeat(281),
        platform: 'x',
        status: 'draft',
        scheduledAt: ''
      },
      now
    );

    assert.equal(result.valid, false);
    assert.ok(result.errors[0].includes('281/280'));
  });

  it('accepts valid future scheduled posts with https media URLs', () => {
    const now = Date.parse('2026-05-01T12:00:00.000Z');
    const result = validatePostInput(
      {
        title: 'Release Note',
        content: 'Short update for X followers.',
        platform: 'x',
        status: 'scheduled',
        scheduledAt: '2026-05-02T12:00:00.000Z',
        mediaUrls: ['https://cdn.example.com/banner.png']
      },
      now
    );

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
    assert.equal(isSafeHttpUrl('https://example.com/img.jpg'), true);
    assert.equal(isSafeHttpUrl('data:text/html,<h1>x</h1>'), false);
  });

  it('filters and sorts queue posts by tab, platform, search, and date order', () => {
    const posts = [
      makePost({
        id: 'p1',
        title: 'Beta Launch',
        platform: 'linkedin',
        status: 'scheduled',
        scheduledAt: '2027-06-20T10:00:00.000Z'
      }),
      makePost({
        id: 'p2',
        title: 'Alpha Thread',
        platform: 'x',
        status: 'scheduled',
        scheduledAt: '2027-06-10T10:00:00.000Z',
        hashtags: ['#Launch']
      }),
      makePost({
        id: 'p3',
        title: 'Draft Ideas',
        platform: 'instagram',
        status: 'draft',
        scheduledAt: ''
      }),
      makePost({
        id: 'p4',
        title: 'Failed Publish',
        platform: 'facebook',
        status: 'failed',
        scheduledAt: '2027-06-11T10:00:00.000Z'
      })
    ];

    const upcomingAsc = filterAndSortPosts(posts, {
      tab: 'upcoming',
      search: '',
      platform: 'all',
      status: 'all',
      sortOrder: 'asc'
    });
    assert.deepEqual(
      upcomingAsc.map((p) => p.id),
      ['p2', 'p1']
    );

    const searchTag = filterAndSortPosts(posts, {
      tab: 'all',
      search: '#launch',
      platform: 'x',
      status: 'all',
      sortOrder: 'desc'
    });
    assert.deepEqual(
      searchTag.map((p) => p.id),
      ['p2']
    );

    const failedTab = filterAndSortPosts(posts, {
      tab: 'failed',
      search: '',
      platform: 'all',
      status: 'all',
      sortOrder: 'asc'
    });
    assert.deepEqual(
      failedTab.map((p) => p.id),
      ['p4']
    );
  });

  it('protects CSV export against spreadsheet formula injection', () => {
    const csv = buildPostsCsv([
      makePost({ title: '=HYPERLINK("https://evil.test")', content: '+SUM(A1:A2)' })
    ]);
    assert.ok(csv.includes(`"'=HYPERLINK(""https://evil.test"")"`));
    assert.ok(csv.includes(`"'+SUM(A1:A2)"`));
  });

  it('derives accurate workspace operational metrics from real records', () => {
    const posts = [
      makePost({ id: 'p1', platform: 'linkedin', status: 'scheduled', aiGenerated: true }),
      makePost({ id: 'p2', platform: 'linkedin', status: 'published', aiGenerated: true }),
      makePost({ id: 'p3', platform: 'x', status: 'draft', aiGenerated: false }),
      makePost({ id: 'p4', platform: 'instagram', status: 'failed', aiGenerated: false })
    ];
    const rules: AutomationRuleRecord[] = [
      {
        id: 'r1',
        userId: 'u1',
        type: 'content_repurposing',
        name: 'Repurpose',
        description: '',
        trigger: '',
        action: '',
        enabled: true,
        configSummary: '',
        targetPlatforms: ['x'],
        preferredHour: '10:00',
        runs: 3,
        lastExecutedAt: '',
        lastError: ''
      },
      {
        id: 'r2',
        userId: 'u1',
        type: 'ai_hashtags',
        name: 'Hashtags',
        description: '',
        trigger: '',
        action: '',
        enabled: false,
        configSummary: '',
        targetPlatforms: ['linkedin'],
        preferredHour: '09:00',
        runs: 2,
        lastExecutedAt: '',
        lastError: ''
      }
    ];
    const logs: ActivityLogRecord[] = [
      { id: 'a1', userId: 'u1', eventType: 'ai_generated', title: 'Gen 1', detail: '', platform: 'linkedin' },
      { id: 'a2', userId: 'u1', eventType: 'post_published', title: 'Pub 1', detail: '', platform: 'linkedin' }
    ];

    const metrics = deriveWorkspaceMetrics(posts, rules, logs);
    assert.equal(metrics.totalPosts, 4);
    assert.equal(metrics.scheduledPosts, 1);
    assert.equal(metrics.publishedPosts, 1);
    assert.equal(metrics.draftPosts, 1);
    assert.equal(metrics.failedPosts, 1);
    assert.equal(metrics.aiGeneratedPosts, 2);
    assert.equal(metrics.aiGenerationEvents, 1);
    assert.equal(metrics.activeAutomations, 1);
    assert.equal(metrics.totalAutomationRuns, 5);
    const li = metrics.channelDistribution.find((c) => c.id === 'linkedin');
    assert.equal(li?.count, 2);
    assert.equal(li?.pct, 50);
  });
});
