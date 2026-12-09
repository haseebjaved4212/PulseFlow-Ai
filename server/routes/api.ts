import express from 'express';
import { z } from 'zod';
import {
  requireFirebaseAuth,
  requireSchedulerOrUserAuth,
  type AuthenticatedRequest
} from '../middleware/auth';
import { createRateLimiter } from '../middleware/rateLimit';
import {
  AiServiceError,
  generateSocialCopy,
  regenerateSingleVariant,
  repurposePostCopy,
  suggestHashtags
} from '../services/geminiService';
import {
  getPlatformAdapterStatuses,
  publishToPlatform
} from '../integrations/platformAdapters';
import { schedulerStore } from '../jobs/schedulerStore';
import { PLATFORMS, type PlatformId } from '../../src/types/domain';

const platformSchema = z.enum(['linkedin', 'instagram', 'facebook', 'x']);

const brandContextSchema = z
  .object({
    brandName: z.string().max(120).optional(),
    brandDescription: z.string().max(1000).optional(),
    targetAudience: z.string().max(300).optional(),
    preferredTone: z
      .enum([
        'Professional',
        'Conversational',
        'Educational',
        'Persuasive',
        'Friendly',
        'Inspirational',
        'Humorous'
      ])
      .optional(),
    writingGuidelines: z.string().max(1500).optional(),
    preferredLanguage: z.string().max(40).optional(),
    brandKeywords: z.array(z.string().max(60)).max(25).optional(),
    restrictedPhrases: z.array(z.string().max(80)).max(25).optional(),
    defaultHashtags: z.array(z.string().max(60)).max(20).optional()
  })
  .nullable()
  .optional();

const generateCopySchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters.').max(500),
  description: z.string().max(1500).optional().default(''),
  platform: platformSchema,
  audience: z.string().max(300).optional().default(''),
  tone: z.string().min(1).max(60),
  contentType: z.string().max(80).optional().default('Thought Leadership'),
  language: z.string().max(40).optional().default('English'),
  keywords: z.array(z.string().max(50)).max(15).optional().default([]),
  ctaPreference: z.string().max(250).optional().default(''),
  hashtagPreference: z.enum(['none', 'minimal', 'standard']).optional().default('standard'),
  brandSettings: brandContextSchema
});

const regenerateSchema = generateCopySchema.extend({
  existingTexts: z.array(z.string().max(5000)).max(5).default([]),
  angleHint: z.string().max(120).optional()
});

const repurposeSchema = z.object({
  sourceTitle: z.string().trim().min(1).max(160),
  sourceContent: z.string().trim().min(10, 'Source post content is too short to repurpose.').max(10000),
  sourcePlatform: platformSchema,
  targetPlatforms: z.array(platformSchema).min(1).max(3),
  brandSettings: brandContextSchema
});

const hashtagsSchema = z.object({
  topic: z.string().trim().min(2).max(300),
  content: z.string().trim().min(5).max(10000),
  platform: platformSchema,
  brandSettings: brandContextSchema
});

const publishExecuteSchema = z.object({
  postId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  platform: platformSchema,
  title: z.string().min(1).max(160),
  content: z.string().min(1).max(63206),
  mediaUrls: z.array(z.string().max(500)).max(10).optional().default([])
});

const createJobSchema = z.object({
  id: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/).optional(),
  postId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  platform: platformSchema,
  title: z.string().min(1).max(160),
  content: z.string().min(1).max(63206),
  mediaUrls: z.array(z.string().max(500)).max(10).optional().default([]),
  scheduledFor: z.string().refine((val) => Number.isFinite(Date.parse(val)), {
    message: 'scheduledFor must be a valid ISO timestamp.'
  })
});

const queueAssistantSchema = z.object({
  drafts: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        title: z.string().min(1).max(160),
        platform: platformSchema
      })
    )
    .max(20),
  existingScheduledSlots: z.array(
    z.object({
      platform: platformSchema,
      scheduledAt: z.string()
    })
  ),
  preferredHour: z.string().regex(/^\d{2}:\d{2}$/).default('10:00'),
  timezone: z.string().min(1).max(64).default('UTC')
});

const bestTimeSchema = z.object({
  platform: platformSchema,
  preferredHour: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  timezone: z.string().min(1).max(64).default('UTC')
});

export function createApiRouter() {
  const router = express.Router();

  const generalLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 120,
    keyPrefix: 'api'
  });

  const aiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
    keyPrefix: 'ai'
  });

  router.use(generalLimiter);

  // Public health endpoint (no secrets exposed)
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'pulseflow-ai-api',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString()
    });
  });

  // Honest platform integration status
  router.get('/platforms/status', requireFirebaseAuth, (_req, res) => {
    res.json({
      platforms: getPlatformAdapterStatuses(),
      demoPublishingAvailable: true
    });
  });

  // Gemini AI endpoints
  router.post('/ai/generate', requireFirebaseAuth, aiLimiter, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = generateCopySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid AI copy request payload.',
            details: parsed.error.issues
          }
        });
        return;
      }
      const result = await generateSocialCopy(parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/regenerate', requireFirebaseAuth, aiLimiter, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = regenerateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid regeneration payload.'
          }
        });
        return;
      }
      const result = await regenerateSingleVariant(parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/repurpose', requireFirebaseAuth, aiLimiter, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = repurposeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid repurpose payload.'
          }
        });
        return;
      }
      const result = await repurposePostCopy(parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/hashtags', requireFirebaseAuth, aiLimiter, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = hashtagsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid hashtag request.'
          }
        });
        return;
      }
      const result = await suggestHashtags(parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Immediate Publish Endpoint (Live Adapter or explicitly labeled Demo Publishing Mode)
  router.post('/publish/execute', requireFirebaseAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = publishExecuteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid publish payload.'
          }
        });
        return;
      }

      const outcome = await publishToPlatform(parsed.data);
      if (!outcome.success) {
        res.status(502).json({
          error: {
            code: 'PUBLISH_FAILED',
            message: outcome.message,
            mode: outcome.mode
          }
        });
        return;
      }

      res.json(outcome);
    } catch (err) {
      next(err);
    }
  });

  // Persistent Server-Side Scheduled Jobs API
  router.get('/jobs', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const jobs = schedulerStore.listJobsForUser(req.user!.uid);
    res.json({ jobs });
  });

  router.post('/jobs', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const parsed = createJobSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid scheduled job payload.'
        }
      });
      return;
    }

    const scheduledMs = Date.parse(parsed.data.scheduledFor);
    if (scheduledMs < Date.now() - 60_000) {
      res.status(400).json({
        error: {
          code: 'PAST_SCHEDULE_DATE',
          message: 'Scheduled publication time must be in the future.'
        }
      });
      return;
    }

    const result = schedulerStore.upsertJob({
      ...parsed.data,
      userId: req.user!.uid
    });
    res.status(result.deduplicated ? 200 : 201).json(result);
  });

  router.post('/jobs/:jobId/cancel', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const jobId = String(req.params.jobId || '');
    const cancelled = schedulerStore.cancelJob(jobId, req.user!.uid);
    if (!cancelled) {
      res.status(404).json({
        error: { code: 'JOB_NOT_FOUND', message: 'Scheduled job not found for your account.' }
      });
      return;
    }
    res.json({ job: cancelled });
  });

  router.post('/jobs/post/:postId/cancel', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const postId = String(req.params.postId || '');
    const cancelledCount = schedulerStore.cancelJobsForPost(postId, req.user!.uid);
    res.json({ cancelledCount });
  });

  router.post('/jobs/:jobId/retry', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const jobId = String(req.params.jobId || '');
    const retried = schedulerStore.retryJob(jobId, req.user!.uid);
    if (!retried) {
      res.status(400).json({
        error: {
          code: 'RETRY_NOT_ELIGIBLE',
          message: 'Only failed jobs owned by your account can be retried.'
        }
      });
      return;
    }
    res.json({ job: retried });
  });

  // Cloud Scheduler / Dev Worker Execution Endpoint
  router.post('/scheduler/tick', requireSchedulerOrUserAuth, async (_req, res, next) => {
    try {
      const result = await schedulerStore.processDueJobs(Date.now());
      res.json({
        processedCount: result.processed.length,
        skippedCount: result.skipped,
        processed: result.processed
      });
    } catch (err) {
      next(err);
    }
  });

  // Automation 3: Content Queue Assistant (slot allocator)
  router.post('/automations/queue-assistant', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const parsed = queueAssistantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid queue assistant input.' }
      });
      return;
    }

    const { drafts, existingScheduledSlots, preferredHour } = parsed.data;
    const occupied = new Set(
      existingScheduledSlots.map((slot) => `${slot.platform}::${slot.scheduledAt.slice(0, 13)}`)
    );

    const [prefH, prefM] = preferredHour.split(':').map(Number);
    const recommendations: Array<{ postId: string; title: string; platform: PlatformId; suggestedAt: string }> = [];

    let dayOffset = 1;
    for (const draft of drafts) {
      let assigned = '';
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const candidate = new Date();
        candidate.setDate(candidate.getDate() + dayOffset + attempt);
        candidate.setHours(prefH, prefM, 0, 0);
        const iso = candidate.toISOString();
        const key = `${draft.platform}::${iso.slice(0, 13)}`;
        if (!occupied.has(key)) {
          occupied.add(key);
          assigned = iso;
          dayOffset += attempt + 1;
          break;
        }
      }
      if (assigned) {
        recommendations.push({
          postId: draft.id,
          title: draft.title,
          platform: draft.platform,
          suggestedAt: assigned
        });
      }
    }

    res.json({
      recommendations,
      note: 'Open publishing slots assigned using your configured preferred posting hour without platform conflicts.'
    });
  });

  // Automation 4: Best-Time Scheduling Assistant (honestly labeled as estimated)
  router.post('/automations/best-time', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
    const parsed = bestTimeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid best-time request.' }
      });
      return;
    }

    const meta = PLATFORMS[parsed.data.platform];
    const hours = parsed.data.preferredHour
      ? Array.from(new Set([parsed.data.preferredHour, ...meta.recommendedHours])).slice(0, 3)
      : meta.recommendedHours;

    res.json({
      platform: meta.id,
      platformLabel: meta.label,
      timezone: parsed.data.timezone,
      dataSource: 'estimated',
      isEstimated: true,
      recommendedDays: meta.recommendedDays,
      recommendedHours: hours,
      disclaimer: meta.estimatedNote
    });
  });

  // Centralized safe error handler
  router.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof AiServiceError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message
        }
      });
      return;
    }

    console.error('[API Error]', err instanceof Error ? err.message : 'Unknown server error');
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred. Please try again.'
      }
    });
  });

  return router;
}
