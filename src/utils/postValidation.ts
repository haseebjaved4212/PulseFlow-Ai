import {
  PLATFORMS,
  type ActivityLogRecord,
  type AutomationRuleRecord,
  type PlatformId,
  type PostRecord,
  type PostStatus
} from '../types/domain';
import { isPastDate } from './dateUtils';

export interface PostValidationInput {
  title: string;
  content: string;
  platform: PlatformId;
  status: PostStatus;
  scheduledAt: string;
  mediaUrls?: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validatePostInput(input: PostValidationInput, nowMs = Date.now()): ValidationResult {
  const errors: string[] = [];
  const title = input.title.trim();
  const content = input.content.trim();
  const meta = PLATFORMS[input.platform];

  if (!title) {
    errors.push('Post title is required.');
  } else if (title.length > 160) {
    errors.push('Post title must be 160 characters or fewer.');
  }

  if (!content) {
    errors.push('Post content cannot be empty.');
  } else if (meta && content.length > meta.charLimit) {
    errors.push(`Content exceeds ${meta.label} limit (${content.length}/${meta.charLimit} characters).`);
  }

  if (input.status === 'scheduled') {
    if (!input.scheduledAt) {
      errors.push('Scheduled posts require a valid publication date and time.');
    } else if (isPastDate(input.scheduledAt, nowMs)) {
      errors.push('Scheduled date and time must be in the future.');
    }
  }

  if (input.mediaUrls?.length) {
    if (input.mediaUrls.length > 10) {
      errors.push('You can attach at most 10 media URLs.');
    }
    for (const url of input.mediaUrls) {
      if (url.trim() && !isSafeHttpUrl(url)) {
        errors.push(`Invalid media URL "${url}". Only http:// and https:// URLs are permitted.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export type QueueTab = 'all' | 'upcoming' | 'pending' | 'drafts' | 'published' | 'failed';

export interface QueueFilterOptions {
  tab: QueueTab;
  search: string;
  platform: PlatformId | 'all';
  status: PostStatus | 'all';
  sortOrder: 'asc' | 'desc';
}

export function filterAndSortPosts(posts: PostRecord[], options: QueueFilterOptions): PostRecord[] {
  const query = options.search.trim().toLowerCase();

  return posts
    .filter((post) => {
      if (options.tab === 'upcoming' && post.status !== 'scheduled' && post.status !== 'publishing') {
        return false;
      }
      if (options.tab === 'pending' && post.status !== 'pending_review') {
        return false;
      }
      if (options.tab === 'drafts' && post.status !== 'draft') {
        return false;
      }
      if (options.tab === 'published' && post.status !== 'published') {
        return false;
      }
      if (options.tab === 'failed' && post.status !== 'failed' && post.status !== 'cancelled') {
        return false;
      }

      if (options.status !== 'all' && post.status !== options.status) {
        return false;
      }
      if (options.platform !== 'all' && post.platform !== options.platform) {
        return false;
      }
      if (query) {
        const haystack = `${post.title} ${post.content} ${post.hashtags.join(' ')}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aTime = Date.parse(a.scheduledAt || a.publishedAt || a.createdAt || '') || 0;
      const bTime = Date.parse(b.scheduledAt || b.publishedAt || b.createdAt || '') || 0;
      return options.sortOrder === 'asc' ? aTime - bTime : bTime - aTime;
    });
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildPostsCsv(posts: PostRecord[]): string {
  const headers = [
    'ID',
    'Title',
    'Platform',
    'Status',
    'Scheduled At',
    'Timezone',
    'Published At',
    'Publish Mode',
    'AI Generated',
    'Hashtags',
    'Content'
  ];

  const rows = posts.map((post) =>
    [
      post.id,
      post.title,
      PLATFORMS[post.platform]?.label || post.platform,
      post.status,
      post.scheduledAt,
      post.timezone,
      post.publishedAt,
      post.publishMode,
      post.aiGenerated ? 'Yes' : 'No',
      post.hashtags.join(' '),
      post.content
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function downloadPostsCsv(posts: PostRecord[]): void {
  const csv = buildPostsCsv(posts);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pulseflow-queue-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export interface WorkspaceMetrics {
  totalPosts: number;
  scheduledPosts: number;
  publishedPosts: number;
  draftPosts: number;
  pendingReviewPosts: number;
  failedPosts: number;
  cancelledPosts: number;
  aiGeneratedPosts: number;
  aiGenerationEvents: number;
  activeAutomations: number;
  totalAutomations: number;
  totalAutomationRuns: number;
  channelDistribution: Array<{
    id: PlatformId;
    label: string;
    color: string;
    count: number;
    pct: number;
  }>;
}

export function deriveWorkspaceMetrics(
  posts: PostRecord[],
  rules: AutomationRuleRecord[],
  activityLogs: ActivityLogRecord[]
): WorkspaceMetrics {
  const totalPosts = posts.length;
  const scheduledPosts = posts.filter((p) => p.status === 'scheduled').length;
  const publishedPosts = posts.filter((p) => p.status === 'published').length;
  const draftPosts = posts.filter((p) => p.status === 'draft').length;
  const pendingReviewPosts = posts.filter((p) => p.status === 'pending_review').length;
  const failedPosts = posts.filter((p) => p.status === 'failed').length;
  const cancelledPosts = posts.filter((p) => p.status === 'cancelled').length;
  const aiGeneratedPosts = posts.filter((p) => p.aiGenerated).length;
  const aiGenerationEvents = activityLogs.filter((l) => l.eventType === 'ai_generated').length;
  const activeAutomations = rules.filter((r) => r.enabled).length;
  const totalAutomations = rules.length;
  const totalAutomationRuns = rules.reduce((sum, r) => sum + (r.runs || 0), 0);

  const channelDistribution = (Object.keys(PLATFORMS) as PlatformId[]).map((id) => {
    const count = posts.filter((p) => p.platform === id).length;
    const pct = totalPosts > 0 ? Math.round((count / totalPosts) * 100) : 0;
    return {
      id,
      label: PLATFORMS[id].label,
      color: PLATFORMS[id].color,
      count,
      pct
    };
  });

  return {
    totalPosts,
    scheduledPosts,
    publishedPosts,
    draftPosts,
    pendingReviewPosts,
    failedPosts,
    cancelledPosts,
    aiGeneratedPosts,
    aiGenerationEvents,
    activeAutomations,
    totalAutomations,
    totalAutomationRuns,
    channelDistribution
  };
}
