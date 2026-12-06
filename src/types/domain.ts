export type PlatformId = 'linkedin' | 'instagram' | 'facebook' | 'x';

export type PostStatus =
  | 'draft'
  | 'pending_review'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'cancelled';

export type JobStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'retrying'
  | 'failed'
  | 'cancelled';

export type AutomationRuleType =
  | 'content_repurposing'
  | 'ai_hashtags'
  | 'queue_assistant'
  | 'best_time_assistant';

export type ActivityEventType =
  | 'post_created'
  | 'ai_generated'
  | 'post_scheduled'
  | 'post_edited'
  | 'post_published'
  | 'publishing_failed'
  | 'automation_executed'
  | 'brand_updated'
  | 'template_saved';

export type WritingTone =
  | 'Professional'
  | 'Conversational'
  | 'Educational'
  | 'Persuasive'
  | 'Friendly'
  | 'Inspirational'
  | 'Humorous';

export type ContentType =
  | 'Thought Leadership'
  | 'Product Announcement'
  | 'How-To / Educational'
  | 'Case Study'
  | 'Community Question'
  | 'Event / Webinar'
  | 'Behind the Scenes';

export interface PlatformMeta {
  id: PlatformId;
  label: string;
  shortLabel: string;
  color: string;
  charLimit: number;
  recommendedHours: string[];
  recommendedDays: string[];
  estimatedNote: string;
}

export const PLATFORMS: Record<PlatformId, PlatformMeta> = {
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    shortLabel: 'LI',
    color: '#0A66C2',
    charLimit: 3000,
    recommendedHours: ['09:00', '11:30', '17:00'],
    recommendedDays: ['Tuesday', 'Wednesday', 'Thursday'],
    estimatedNote: 'Estimated B2B workday peak windows (no historical LinkedIn analytics connected).'
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    shortLabel: 'IG',
    color: '#E1306C',
    charLimit: 2200,
    recommendedHours: ['11:00', '14:00', '18:30'],
    recommendedDays: ['Monday', 'Wednesday', 'Friday'],
    estimatedNote: 'Estimated midday and evening browse windows (no historical Instagram analytics connected).'
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    shortLabel: 'FB',
    color: '#1877F2',
    charLimit: 63206,
    recommendedHours: ['10:00', '13:30', '16:00'],
    recommendedDays: ['Tuesday', 'Thursday', 'Friday'],
    estimatedNote: 'Estimated community engagement windows (no historical Facebook analytics connected).'
  },
  x: {
    id: 'x',
    label: 'X (Twitter)',
    shortLabel: 'X',
    color: '#94A3B8',
    charLimit: 280,
    recommendedHours: ['08:30', '12:15', '17:30'],
    recommendedDays: ['Monday', 'Tuesday', 'Thursday'],
    estimatedNote: 'Estimated fast-feed windows (no historical X analytics connected).'
  }
};

export const PLATFORM_LIST: PlatformMeta[] = Object.values(PLATFORMS);

export const WRITING_TONES: WritingTone[] = [
  'Professional',
  'Conversational',
  'Educational',
  'Persuasive',
  'Friendly',
  'Inspirational',
  'Humorous'
];

export const CONTENT_TYPES: ContentType[] = [
  'Thought Leadership',
  'Product Announcement',
  'How-To / Educational',
  'Case Study',
  'Community Question',
  'Event / Webinar',
  'Behind the Scenes'
];

export const LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Arabic',
  'Urdu'
];

export const POST_STATUS_META: Record<
  PostStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending_review: { label: 'Pending Review', tone: 'warning' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  publishing: { label: 'Publishing', tone: 'warning' },
  published: { label: 'Published', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' }
};

export interface UserProfile {
  userId: string;
  email: string;
  displayName: string;
  photoURL: string;
  timezone: string;
  theme: 'dark' | 'light';
  seeded: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PostRecord {
  id: string;
  userId: string;
  title: string;
  content: string;
  platform: PlatformId;
  status: PostStatus;
  scheduledAt: string;
  timezone: string;
  hashtags: string[];
  mediaUrls: string[];
  aiGenerated: boolean;
  publishMode: 'none' | 'demo' | 'live';
  externalPostId: string;
  errorMessage: string;
  publishedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ScheduledJobRecord {
  id: string;
  userId: string;
  postId: string;
  idempotencyKey: string;
  platform: PlatformId;
  scheduledFor: string;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string;
  lastError: string;
  resultMode: 'none' | 'demo' | 'live';
  createdAt?: string;
  updatedAt?: string;
}

export interface AutomationRuleRecord {
  id: string;
  userId: string;
  type: AutomationRuleType;
  name: string;
  description: string;
  trigger: string;
  action: string;
  enabled: boolean;
  configSummary: string;
  targetPlatforms: PlatformId[];
  preferredHour: string;
  runs: number;
  lastExecutedAt: string;
  lastError: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AutomationLogRecord {
  id: string;
  userId: string;
  ruleId: string;
  ruleName: string;
  ruleType: AutomationRuleType;
  idempotencyKey: string;
  status: 'success' | 'failed' | 'skipped';
  summary: string;
  itemsAffected: number;
  errorMessage: string;
  createdAt?: string;
}

export interface ActivityLogRecord {
  id: string;
  userId: string;
  eventType: ActivityEventType;
  title: string;
  detail: string;
  platform: PlatformId | 'system';
  createdAt?: string;
}

export interface BrandSettingsRecord {
  userId: string;
  brandName: string;
  brandDescription: string;
  targetAudience: string;
  preferredTone: WritingTone;
  writingGuidelines: string;
  preferredLanguage: string;
  brandKeywords: string[];
  restrictedPhrases: string[];
  defaultHashtags: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ContentTemplateRecord {
  id: string;
  userId: string;
  name: string;
  category: string;
  platform: PlatformId;
  tone: WritingTone;
  topicTemplate: string;
  descriptionTemplate: string;
  ctaPreference: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiCopyVariation {
  id: string;
  angle: string;
  headline: string;
  text: string;
  hashtags: string[];
  cta: string;
  charCount: number;
  charLimit: number;
  isWithinLimit: boolean;
  platform: PlatformId;
}

export interface PlatformAdapterStatus {
  id: PlatformId;
  label: string;
  connected: boolean;
  mode: 'live' | 'demo';
  apiStandard: string;
  oauthFlow: string;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  approvalRequirements: string;
  analyticsConnected: boolean;
  charLimit: number;
}
