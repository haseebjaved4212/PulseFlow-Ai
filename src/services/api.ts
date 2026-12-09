import { auth } from '../lib/firebase';
import type {
  AiCopyVariation,
  BrandSettingsRecord,
  PlatformAdapterStatus,
  PlatformId
} from '../types/domain';

interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
  };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to perform this action.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
}

async function requestJson<T>(
  endpoint: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number } = {}
): Promise<T> {
  const { method = 'GET', body, timeoutMs = 32000 } = options;
  const headers = await getAuthHeaders();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? ((await response.json()) as T & ApiErrorShape)
      : null;

    if (!response.ok) {
      const msg = data?.error?.message || `Server request failed with HTTP ${response.status}.`;
      throw new Error(msg);
    }

    if (!data) {
      throw new Error('Unexpected empty response from server.');
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('The request timed out. Please check your connection and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPlatformStatuses(): Promise<{
  platforms: PlatformAdapterStatus[];
  demoPublishingAvailable: boolean;
}> {
  return requestJson('/api/platforms/status', { method: 'GET' });
}

export async function generateAiVariations(payload: {
  topic: string;
  description: string;
  platform: PlatformId;
  audience: string;
  tone: string;
  contentType: string;
  language: string;
  keywords: string[];
  ctaPreference: string;
  hashtagPreference: 'none' | 'minimal' | 'standard';
  brandSettings: BrandSettingsRecord | null;
}): Promise<{ variations: AiCopyVariation[]; model: string }> {
  return requestJson('/api/ai/generate', { method: 'POST', body: payload });
}

export async function regenerateAiVariation(payload: {
  topic: string;
  description: string;
  platform: PlatformId;
  audience: string;
  tone: string;
  contentType: string;
  language: string;
  keywords: string[];
  ctaPreference: string;
  hashtagPreference: 'none' | 'minimal' | 'standard';
  brandSettings: BrandSettingsRecord | null;
  existingTexts: string[];
  angleHint?: string;
}): Promise<{ variation: AiCopyVariation; model: string }> {
  return requestJson('/api/ai/regenerate', { method: 'POST', body: payload });
}

export async function repurposePostWithAi(payload: {
  sourceTitle: string;
  sourceContent: string;
  sourcePlatform: PlatformId;
  targetPlatforms: PlatformId[];
  brandSettings: BrandSettingsRecord | null;
}): Promise<{
  repurposed: Array<{
    platform: PlatformId;
    title: string;
    content: string;
    hashtags: string[];
    charCount: number;
    charLimit: number;
    isWithinLimit: boolean;
  }>;
  model: string;
}> {
  return requestJson('/api/ai/repurpose', { method: 'POST', body: payload });
}

export async function suggestHashtagsWithAi(payload: {
  topic: string;
  content: string;
  platform: PlatformId;
  brandSettings: BrandSettingsRecord | null;
}): Promise<{ hashtags: Array<{ tag: string; rationale: string }>; model: string }> {
  return requestJson('/api/ai/hashtags', { method: 'POST', body: payload });
}

export async function executePlatformPublish(payload: {
  postId: string;
  platform: PlatformId;
  title: string;
  content: string;
  mediaUrls: string[];
}): Promise<{
  success: boolean;
  mode: 'live' | 'demo';
  externalPostId: string;
  publishedAt: string;
  message: string;
}> {
  return requestJson('/api/publish/execute', { method: 'POST', body: payload });
}

export async function registerServerScheduledJob(payload: {
  id?: string;
  postId: string;
  platform: PlatformId;
  title: string;
  content: string;
  mediaUrls: string[];
  scheduledFor: string;
}): Promise<{ job: { id: string; idempotencyKey: string; status: string }; deduplicated: boolean }> {
  return requestJson('/api/jobs', { method: 'POST', body: payload });
}

export async function cancelServerJobsForPost(postId: string): Promise<{ cancelledCount: number }> {
  return requestJson(`/api/jobs/post/${encodeURIComponent(postId)}/cancel`, { method: 'POST' });
}

export async function triggerSchedulerTick(): Promise<{
  processedCount: number;
  skippedCount: number;
  processed: Array<{
    id: string;
    postId: string;
    status: string;
    resultMode: 'none' | 'demo' | 'live';
    externalPostId: string;
    publishedAt: string;
    lastError: string;
    attempts: number;
  }>;
}> {
  return requestJson('/api/scheduler/tick', { method: 'POST' });
}

export async function runQueueAssistantApi(payload: {
  drafts: Array<{ id: string; title: string; platform: PlatformId }>;
  existingScheduledSlots: Array<{ platform: PlatformId; scheduledAt: string }>;
  preferredHour: string;
  timezone: string;
}): Promise<{
  recommendations: Array<{ postId: string; title: string; platform: PlatformId; suggestedAt: string }>;
  note: string;
}> {
  return requestJson('/api/automations/queue-assistant', { method: 'POST', body: payload });
}

export async function runBestTimeAssistantApi(payload: {
  platform: PlatformId;
  preferredHour?: string;
  timezone: string;
}): Promise<{
  platform: PlatformId;
  platformLabel: string;
  timezone: string;
  dataSource: 'estimated';
  isEstimated: boolean;
  recommendedDays: string[];
  recommendedHours: string[];
  disclaimer: string;
}> {
  return requestJson('/api/automations/best-time', { method: 'POST', body: payload });
}
