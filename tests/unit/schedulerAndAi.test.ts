import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildIdempotencyKey,
  computeBackoffMs,
  SchedulerStore
} from '../../server/jobs/schedulerStore';
import {
  buildBrandContextPrompt,
  ensureDistinctVariations,
  normalizeHashtags,
  validateAndFormatVariation
} from '../../server/services/geminiService';
import {
  getPlatformAdapterStatuses,
  publishToPlatform
} from '../../server/integrations/platformAdapters';

function createTempStoreFile(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulseflow-test-'));
  return path.join(dir, 'jobs.json');
}

describe('SchedulerStore durability, idempotency, retries & restart recovery', () => {
  it('prevents duplicate scheduled jobs with identical postId and scheduledFor timestamp', () => {
    const storeFile = createTempStoreFile();
    const store = new SchedulerStore(storeFile);

    const first = store.upsertJob({
      userId: 'user_1',
      postId: 'post_abc',
      platform: 'linkedin',
      title: 'Launch Post',
      content: 'Ready to ship.',
      scheduledFor: '2027-05-01T10:00:00.000Z'
    });
    const second = store.upsertJob({
      userId: 'user_1',
      postId: 'post_abc',
      platform: 'linkedin',
      title: 'Launch Post',
      content: 'Ready to ship.',
      scheduledFor: '2027-05-01T10:00:00.000Z'
    });

    assert.equal(first.deduplicated, false);
    assert.equal(second.deduplicated, true);
    assert.equal(first.job.id, second.job.id);
    assert.equal(first.job.idempotencyKey, buildIdempotencyKey('post_abc', '2027-05-01T10:00:00.000Z'));

    fs.rmSync(path.dirname(storeFile), { recursive: true, force: true });
  });

  it('applies exponential backoff on transient failures and transitions to failed after maxAttempts', async () => {
    const storeFile = createTempStoreFile();
    const store = new SchedulerStore(storeFile);
    const dueIso = '2026-01-01T10:00:00.000Z';

    const { job } = store.upsertJob({
      userId: 'user_1',
      postId: 'post_retry',
      platform: 'x',
      title: 'Retry Test',
      content: 'Testing backoff.',
      scheduledFor: dueIso,
      maxAttempts: 2
    });

    const transientPublisher = async () => ({
      success: false,
      mode: 'live' as const,
      externalPostId: '',
      publishedAt: '',
      message: 'HTTP 429 rate limited',
      transientFailure: true
    });

    const t1 = Date.parse('2026-01-01T10:01:00.000Z');
    const run1 = await store.processDueJobs(t1, transientPublisher);
    assert.equal(run1.processed.length, 1);
    assert.equal(run1.processed[0].status, 'retrying');
    assert.equal(run1.processed[0].attempts, 1);
    assert.equal(computeBackoffMs(1), 30_000);
    assert.equal(computeBackoffMs(2), 60_000);

    // Not due yet 10 seconds later
    const runEarly = await store.processDueJobs(t1 + 10_000, transientPublisher);
    assert.equal(runEarly.processed.length, 0);

    // Due after backoff window -> reaches maxAttempts (2) -> terminal failed
    const run2 = await store.processDueJobs(t1 + 35_000, transientPublisher);
    assert.equal(run2.processed.length, 1);
    assert.equal(run2.processed[0].status, 'failed');
    assert.equal(run2.processed[0].attempts, 2);

    // Manual retry resets failed job back to queued
    const retried = store.retryJob(job.id, 'user_1');
    assert.equal(retried?.status, 'queued');
    assert.equal(retried?.attempts, 0);

    fs.rmSync(path.dirname(storeFile), { recursive: true, force: true });
  });

  it('persists jobs to disk and recovers interrupted processing jobs after restart', () => {
    const storeFile = createTempStoreFile();
    fs.writeFileSync(
      storeFile,
      JSON.stringify([
        {
          id: 'job_crash',
          userId: 'user_1',
          postId: 'post_1',
          idempotencyKey: 'idem_1',
          platform: 'linkedin',
          title: 'Crash Test',
          content: 'Body',
          mediaUrls: [],
          scheduledFor: '2026-01-01T10:00:00.000Z',
          status: 'processing',
          attempts: 1,
          maxAttempts: 3,
          nextRetryAt: '',
          lastError: '',
          resultMode: 'none',
          externalPostId: '',
          publishedAt: '',
          createdAt: '2026-01-01T09:00:00.000Z',
          updatedAt: '2026-01-01T10:00:00.000Z'
        }
      ]),
      'utf-8'
    );

    const recoveredStore = new SchedulerStore(storeFile);
    const recovered = recoveredStore.getJob('job_crash');
    assert.equal(recovered?.status, 'retrying');
    assert.ok(recovered?.lastError.includes('Recovered'));

    fs.rmSync(path.dirname(storeFile), { recursive: true, force: true });
  });
});

describe('Gemini formatting helpers & honest platform adapter status', () => {
  it('injects brand profile fields including restricted phrases into prompt context', () => {
    const ctx = buildBrandContextPrompt({
      brandName: 'PulseFlow Studio',
      preferredTone: 'Professional',
      restrictedPhrases: ['game-changer', 'synergy'],
      brandKeywords: ['editorial workflow']
    });
    assert.ok(ctx.includes('PulseFlow Studio'));
    assert.ok(ctx.includes('game-changer, synergy'));
    assert.ok(ctx.includes('editorial workflow'));
  });

  it('normalizes hashtags, checks character limits, and filters duplicate variations', () => {
    assert.deepEqual(normalizeHashtags(['#SaaS', 'saas', 'Content Ops!', '##B2B']), [
      '#SaaS',
      '#ContentOps',
      '#B2B'
    ]);

    const v1 = validateAndFormatVariation(
      { angle: 'Hook', headline: 'H1', text: 'Distinct post copy one.', hashtags: ['SaaS'], cta: 'Reply' },
      'x',
      0
    );
    const v2 = validateAndFormatVariation(
      { angle: 'Dup', headline: 'H2', text: '  distinct post copy one. ', hashtags: [], cta: '' },
      'x',
      1
    );
    const v3 = validateAndFormatVariation(
      { angle: 'Over', headline: 'H3', text: 'x'.repeat(290), hashtags: [], cta: '' },
      'x',
      2
    );

    assert.equal(v1.isWithinLimit, true);
    assert.equal(v3.isWithinLimit, false);
    const distinct = ensureDistinctVariations([v1, v2, v3]);
    assert.equal(distinct.length, 2);
  });

  it('reports honest Demo Publishing Mode when social OAuth env vars are absent', async () => {
    const statuses = getPlatformAdapterStatuses();
    assert.equal(statuses.length, 4);
    const li = statuses.find((s) => s.id === 'linkedin');
    assert.ok(li);
    if (!process.env.LINKEDIN_ACCESS_TOKEN) {
      assert.equal(li.connected, false);
      assert.equal(li.mode, 'demo');
      const outcome = await publishToPlatform({
        postId: 'post_demo_test',
        platform: 'linkedin',
        title: 'Demo Check',
        content: 'Testing honest demo mode.'
      });
      assert.equal(outcome.success, true);
      assert.equal(outcome.mode, 'demo');
      assert.ok(outcome.message.includes('Demo Publishing Mode'));
    }
  });
});
