import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type { JobStatus, PlatformId } from '../../src/types/domain';
import { publishToPlatform, type PublishOutcome } from '../integrations/platformAdapters';

export interface ServerScheduledJob {
  id: string;
  userId: string;
  postId: string;
  idempotencyKey: string;
  platform: PlatformId;
  title: string;
  content: string;
  mediaUrls: string[];
  scheduledFor: string;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string;
  lastError: string;
  resultMode: 'none' | 'demo' | 'live';
  externalPostId: string;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_STORE_PATH = process.env.K_SERVICE
  ? path.join(os.tmpdir(), 'pulseflow-scheduled-jobs.json')
  : path.resolve(process.cwd(), '.data', 'scheduled-jobs.json');
const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 300_000;

export function buildIdempotencyKey(postId: string, scheduledFor: string): string {
  const hash = crypto.createHash('sha256').update(`${postId}::${scheduledFor}`).digest('hex').slice(0, 20);
  return `job-${postId}-${hash}`;
}

export function computeBackoffMs(attempt: number): number {
  const safeAttempt = Math.max(1, Math.min(attempt, 10));
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, safeAttempt - 1));
}

export function isJobDue(job: Pick<ServerScheduledJob, 'status' | 'scheduledFor' | 'nextRetryAt'>, nowMs: number): boolean {
  if (job.status === 'queued') {
    const dueMs = Date.parse(job.scheduledFor);
    return Number.isFinite(dueMs) && dueMs <= nowMs;
  }
  if (job.status === 'retrying') {
    const retryMs = Date.parse(job.nextRetryAt || job.scheduledFor);
    return Number.isFinite(retryMs) && retryMs <= nowMs;
  }
  return false;
}

export class SchedulerStore {
  private readonly storePath: string;
  private jobs: Map<string, ServerScheduledJob> = new Map();
  private inFlight = new Set<string>();

  constructor(storePath = DEFAULT_STORE_PATH) {
    this.storePath = storePath;
    this.load();
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = fs.readFileSync(this.storePath, 'utf-8');
      const parsed = JSON.parse(raw) as ServerScheduledJob[];
      if (Array.isArray(parsed)) {
        for (const job of parsed) {
          if (job && typeof job.id === 'string') {
            // Recover interrupted processing jobs after restart
            if (job.status === 'processing') {
              job.status = 'retrying';
              job.nextRetryAt = new Date().toISOString();
              job.lastError = 'Recovered after server restart';
            }
            this.jobs.set(job.id, job);
          }
        }
      }
    } catch {
      // Start clean if file is corrupted or absent
      this.jobs.clear();
    }
  }

  private persist(): void {
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.storePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(Array.from(this.jobs.values()), null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.storePath);
  }

  public listJobsForUser(userId: string): ServerScheduledJob[] {
    return Array.from(this.jobs.values())
      .filter((j) => j.userId === userId)
      .sort((a, b) => Date.parse(a.scheduledFor) - Date.parse(b.scheduledFor));
  }

  public getJob(jobId: string): ServerScheduledJob | undefined {
    return this.jobs.get(jobId);
  }

  public upsertJob(input: {
    id?: string;
    userId: string;
    postId: string;
    platform: PlatformId;
    title: string;
    content: string;
    mediaUrls?: string[];
    scheduledFor: string;
    maxAttempts?: number;
  }): { job: ServerScheduledJob; deduplicated: boolean } {
    const idempotencyKey = buildIdempotencyKey(input.postId, input.scheduledFor);

    // Idempotency guard: prevent duplicate active/completed job for exact same postId + timestamp
    for (const existing of this.jobs.values()) {
      if (
        existing.userId === input.userId &&
        existing.idempotencyKey === idempotencyKey &&
        existing.status !== 'cancelled'
      ) {
        return { job: existing, deduplicated: true };
      }
    }

    // Cancel any older active jobs for the same post when rescheduling
    const nowIso = new Date().toISOString();
    for (const existing of this.jobs.values()) {
      if (
        existing.userId === input.userId &&
        existing.postId === input.postId &&
        (existing.status === 'queued' || existing.status === 'retrying')
      ) {
        existing.status = 'cancelled';
        existing.updatedAt = nowIso;
        existing.lastError = 'Superseded by rescheduled time slot';
      }
    }

    const job: ServerScheduledJob = {
      id: input.id || `sjob-${crypto.randomUUID().slice(0, 10)}`,
      userId: input.userId,
      postId: input.postId,
      idempotencyKey,
      platform: input.platform,
      title: input.title,
      content: input.content,
      mediaUrls: input.mediaUrls || [],
      scheduledFor: input.scheduledFor,
      status: 'queued',
      attempts: 0,
      maxAttempts: Math.min(5, Math.max(1, input.maxAttempts ?? 3)),
      nextRetryAt: '',
      lastError: '',
      resultMode: 'none',
      externalPostId: '',
      publishedAt: '',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.jobs.set(job.id, job);
    this.persist();
    return { job, deduplicated: false };
  }

  public cancelJob(jobId: string, userId: string): ServerScheduledJob | null {
    const job = this.jobs.get(jobId);
    if (!job || job.userId !== userId) return null;
    if (job.status === 'completed') return job;
    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    this.persist();
    return job;
  }

  public cancelJobsForPost(postId: string, userId: string): number {
    let count = 0;
    const nowIso = new Date().toISOString();
    for (const job of this.jobs.values()) {
      if (job.userId === userId && job.postId === postId && job.status !== 'completed' && job.status !== 'cancelled') {
        job.status = 'cancelled';
        job.updatedAt = nowIso;
        count += 1;
      }
    }
    if (count > 0) this.persist();
    return count;
  }

  public retryJob(jobId: string, userId: string): ServerScheduledJob | null {
    const job = this.jobs.get(jobId);
    if (!job || job.userId !== userId) return null;
    if (job.status !== 'failed') return null;
    const nowIso = new Date().toISOString();
    job.status = 'queued';
    job.attempts = 0;
    job.nextRetryAt = '';
    job.lastError = '';
    job.scheduledFor = nowIso;
    job.updatedAt = nowIso;
    this.persist();
    return job;
  }

  public async processDueJobs(
    nowMs = Date.now(),
    publisher: (payload: {
      postId: string;
      platform: PlatformId;
      title: string;
      content: string;
      mediaUrls?: string[];
    }) => Promise<PublishOutcome> = publishToPlatform
  ): Promise<{ processed: ServerScheduledJob[]; skipped: number }> {
    const processed: ServerScheduledJob[] = [];
    let skipped = 0;

    const candidates = Array.from(this.jobs.values()).filter((job) => isJobDue(job, nowMs));

    for (const job of candidates) {
      if (this.inFlight.has(job.idempotencyKey)) {
        skipped += 1;
        continue;
      }

      this.inFlight.add(job.idempotencyKey);
      try {
        job.status = 'processing';
        job.attempts += 1;
        job.updatedAt = new Date(nowMs).toISOString();
        this.persist();

        const outcome = await publisher({
          postId: job.postId,
          platform: job.platform,
          title: job.title,
          content: job.content,
          mediaUrls: job.mediaUrls
        });

        const doneIso = new Date().toISOString();
        if (outcome.success) {
          job.status = 'completed';
          job.resultMode = outcome.mode;
          job.externalPostId = outcome.externalPostId;
          job.publishedAt = outcome.publishedAt || doneIso;
          job.lastError = '';
          job.nextRetryAt = '';
        } else if (outcome.transientFailure && job.attempts < job.maxAttempts) {
          const delayMs = computeBackoffMs(job.attempts);
          job.status = 'retrying';
          job.lastError = outcome.message;
          job.nextRetryAt = new Date(nowMs + delayMs).toISOString();
        } else {
          job.status = 'failed';
          job.lastError = outcome.message;
          job.nextRetryAt = '';
        }

        job.updatedAt = doneIso;
        this.persist();
        processed.push({ ...job });
      } finally {
        this.inFlight.delete(job.idempotencyKey);
      }
    }

    return { processed, skipped };
  }
}

export const schedulerStore = new SchedulerStore();
