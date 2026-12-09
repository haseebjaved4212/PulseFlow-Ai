import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ActivityEventType,
  ActivityLogRecord,
  AutomationLogRecord,
  AutomationRuleRecord,
  AutomationRuleType,
  BrandSettingsRecord,
  ContentTemplateRecord,
  PlatformId,
  PostRecord,
  PostStatus,
  ScheduledJobRecord,
  UserProfile,
  WritingTone
} from '../types/domain';
import { buildRelativeFutureIso, getBrowserTimezone } from '../utils/dateUtils';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

function tsToIso(value: unknown): string {
  if (!value) return '';
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

function clampString(val: string | undefined | null, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function clampStringList(arr: string[] | undefined | null, maxItems: number): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => String(s).trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, maxItems);
}

// ---------------------------------------------------------------------------
// User Profile & One-Time Starter Workspace Seeding
// ---------------------------------------------------------------------------

export async function ensureUserProfileAndSeed(user: {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const detectedTz = getBrowserTimezone();

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        userId: user.uid,
        email: clampString(user.email, 254),
        displayName: clampString(user.displayName, 120),
        photoURL: clampString(user.photoURL, 500),
        timezone: clampString(detectedTz, 64) || 'UTC',
        theme: 'dark',
        seeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    const currentSnap = await getDoc(userRef);
    const data = currentSnap.data() as Record<string, unknown>;
    const profile: UserProfile = {
      userId: String(data.userId || user.uid),
      email: String(data.email || user.email),
      displayName: String(data.displayName || user.displayName),
      photoURL: String(data.photoURL || user.photoURL),
      timezone: String(data.timezone || detectedTz),
      theme: data.theme === 'light' ? 'light' : 'dark',
      seeded: Boolean(data.seeded),
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt)
    };

    if (!profile.seeded) {
      await seedInitialWorkspaceOnce(user.uid, profile.timezone);
      await updateDoc(userRef, {
        seeded: true,
        updatedAt: serverTimestamp()
      });
      profile.seeded = true;
    }

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfilePreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'theme' | 'timezone' | 'displayName'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.theme) payload.theme = updates.theme;
    if (updates.timezone) payload.timezone = clampString(updates.timezone, 64);
    if (updates.displayName !== undefined) payload.displayName = clampString(updates.displayName, 120);
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function seedInitialWorkspaceOnce(uid: string, timezone: string): Promise<void> {
  const batch = writeBatch(db);

  // 1. Default Brand Settings
  batch.set(doc(db, 'brandSettings', uid), {
    userId: uid,
    brandName: 'PulseFlow Studio',
    brandDescription: 'Modern B2B product and engineering studio sharing practical workflow automation insights.',
    targetAudience: 'Product teams, startup founders, and marketing leads',
    preferredTone: 'Professional',
    writingGuidelines: 'Lead with concrete operational insight. Keep sentences concise and grounded. Avoid vague hype.',
    preferredLanguage: 'English',
    brandKeywords: ['workflow automation', 'content operations', 'editorial calendar', 'team productivity'],
    restrictedPhrases: ['game-changer', 'revolutionize', 'synergy', 'unlock the power of'],
    defaultHashtags: ['#ContentOperations', '#SocialAutomation'],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  // 2. Starter Posts (6 realistic posts covering scheduled, pending_review, draft, published)
  const post1Id = makeSafeId('post');
  const post2Id = makeSafeId('post');
  const post3Id = makeSafeId('post');
  const post4Id = makeSafeId('post');
  const post5Id = makeSafeId('post');
  const post6Id = makeSafeId('post');

  const p1Schedule = buildRelativeFutureIso(1, 9, 30);
  const p2Schedule = buildRelativeFutureIso(2, 12, 15);
  const p3Schedule = buildRelativeFutureIso(4, 18, 30);

  const starterPosts = [
    {
      id: post1Id,
      title: 'Q2 Content Ops Playbook Launch',
      content:
        'Most marketing teams do not have a writing problem—they have a handoff problem. Moving from scattered docs to a single weekly publishing calendar cut our review cycle from three days to two hours.\n\nHow does your team handle multi-channel approvals?',
      platform: 'linkedin' as PlatformId,
      status: 'scheduled' as PostStatus,
      scheduledAt: p1Schedule,
      hashtags: ['#ContentOperations', '#B2BMarketing', '#EditorialWorkflow'],
      aiGenerated: true,
      publishMode: 'none' as const,
      publishedAt: ''
    },
    {
      id: post2Id,
      title: 'Thread Opener: Batching Social Copy',
      content:
        'Write one strong operational insight on Monday, adapt the framing per channel, and let your queue handle the pacing all week. Consistency beats last-minute posting every time. #ContentStrategy #SaaS',
      platform: 'x' as PlatformId,
      status: 'scheduled' as PostStatus,
      scheduledAt: p2Schedule,
      hashtags: ['#ContentStrategy', '#SaaS'],
      aiGenerated: true,
      publishMode: 'none' as const,
      publishedAt: ''
    },
    {
      id: post3Id,
      title: 'Behind the Scenes: Weekly Sprint Board',
      content:
        'A look inside how we structure a five-day publishing sprint: educational deep dives on Tuesday, short tactical tips midweek, and community takeaways on Friday.\n\nSave this cadence for your next content planning session.',
      platform: 'instagram' as PlatformId,
      status: 'scheduled' as PostStatus,
      scheduledAt: p3Schedule,
      hashtags: ['#EditorialCalendar', '#MarketingTeam', '#BehindTheScenes'],
      aiGenerated: false,
      publishMode: 'none' as const,
      publishedAt: ''
    },
    {
      id: post4Id,
      title: 'Community Q&A Topic Poll',
      content:
        'We are hosting next week’s open workshop on social media workflow automation. Which walkthrough would help your team most: repurposing LinkedIn articles into X threads, or setting up approval queues?',
      platform: 'facebook' as PlatformId,
      status: 'pending_review' as PostStatus,
      scheduledAt: buildRelativeFutureIso(5, 14, 0),
      hashtags: ['#CommunityWorkshop', '#DigitalMarketing'],
      aiGenerated: true,
      publishMode: 'none' as const,
      publishedAt: ''
    },
    {
      id: post5Id,
      title: 'Engineering Notes: Idempotent Schedulers',
      content:
        'Draft notes on why social publishing queues need idempotency keys and exponential backoff instead of browser timers. Expand with concrete retry window examples before scheduling.',
      platform: 'linkedin' as PlatformId,
      status: 'draft' as PostStatus,
      scheduledAt: '',
      hashtags: ['#SoftwareEngineering', '#DistributedSystems'],
      aiGenerated: false,
      publishMode: 'none' as const,
      publishedAt: ''
    },
    {
      id: post6Id,
      title: 'Weekly Publishing Architecture Summary',
      content:
        'Published via Demo Mode during workspace setup: structured editorial pipelines keep tone consistent across LinkedIn, Instagram, Facebook, and X without manual copy-pasting.',
      platform: 'linkedin' as PlatformId,
      status: 'published' as PostStatus,
      scheduledAt: buildRelativeFutureIso(-1, 10, 0),
      hashtags: ['#ContentOperations', '#WorkflowAutomation'],
      aiGenerated: true,
      publishMode: 'demo' as const,
      publishedAt: buildRelativeFutureIso(-1, 10, 0)
    }
  ];

  for (const p of starterPosts) {
    batch.set(doc(db, 'posts', p.id), {
      userId: uid,
      title: p.title,
      content: p.content,
      platform: p.platform,
      status: p.status,
      scheduledAt: p.scheduledAt,
      timezone,
      hashtags: p.hashtags,
      mediaUrls: [],
      aiGenerated: p.aiGenerated,
      publishMode: p.publishMode,
      externalPostId: p.publishMode === 'demo' ? `demo-linkedin-seed01` : '',
      errorMessage: '',
      publishedAt: p.publishedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  // 3. Scheduled Jobs for the 3 scheduled starter posts (atomic with posts via existsAfter)
  const scheduledStarterPairs = [
    { postId: post1Id, platform: 'linkedin' as PlatformId, scheduledFor: p1Schedule },
    { postId: post2Id, platform: 'x' as PlatformId, scheduledFor: p2Schedule },
    { postId: post3Id, platform: 'instagram' as PlatformId, scheduledFor: p3Schedule }
  ];

  for (const item of scheduledStarterPairs) {
    const jobId = makeSafeId('job');
    batch.set(doc(db, 'scheduledJobs', jobId), {
      userId: uid,
      postId: item.postId,
      idempotencyKey: `idem_${item.postId}_${item.scheduledFor.slice(0, 16).replace(/[^0-9]/g, '')}`,
      platform: item.platform,
      scheduledFor: item.scheduledFor,
      status: 'queued',
      attempts: 0,
      maxAttempts: 3,
      nextRetryAt: '',
      lastError: '',
      resultMode: 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  // 4. Four real configurable Automation Rules
  const starterRules: Array<{
    type: AutomationRuleType;
    name: string;
    description: string;
    trigger: string;
    action: string;
    enabled: boolean;
    configSummary: string;
    targetPlatforms: PlatformId[];
    preferredHour: string;
  }> = [
    {
      type: 'content_repurposing',
      name: 'Content Repurposing',
      description: 'Adapts a source post into platform-specific drafts for Instagram, Facebook, and X using Gemini, requiring review before scheduling.',
      trigger: 'Manual run or source post selection',
      action: 'Generate channel-specific drafts for review',
      enabled: true,
      configSummary: 'Targets Instagram, Facebook, X with human review gate',
      targetPlatforms: ['instagram', 'facebook', 'x'],
      preferredHour: '10:00'
    },
    {
      type: 'ai_hashtags',
      name: 'AI Hashtag Suggestions',
      description: 'Analyzes a post topic and body with Gemini to recommend specific, non-spammy hashtags you can review and apply.',
      trigger: 'Manual run on any draft or scheduled post',
      action: 'Suggest curated hashtags for approval',
      enabled: true,
      configSummary: 'Generates 6 platform-calibrated hashtags per run',
      targetPlatforms: ['linkedin', 'instagram', 'x'],
      preferredHour: '09:00'
    },
    {
      type: 'queue_assistant',
      name: 'Content Queue Assistant',
      description: 'Assigns approved drafts and pending-review posts into open future calendar slots without platform conflicts.',
      trigger: 'Manual queue sweep',
      action: 'Propose conflict-free schedule slots',
      enabled: true,
      configSummary: 'Schedules approved drafts at 10:00 local window',
      targetPlatforms: ['linkedin', 'instagram', 'facebook', 'x'],
      preferredHour: '10:00'
    },
    {
      type: 'best_time_assistant',
      name: 'Best-Time Scheduling Assistant',
      description: 'Recommends posting windows using your preferences. Clearly labeled as estimated when historical platform engagement is not connected.',
      trigger: 'On schedule planning or manual run',
      action: 'Recommend estimated platform peak windows',
      enabled: true,
      configSummary: 'Estimated posting windows (no external engagement API connected)',
      targetPlatforms: ['linkedin', 'instagram', 'facebook', 'x'],
      preferredHour: '09:30'
    }
  ];

  for (const r of starterRules) {
    batch.set(doc(db, 'automations', makeSafeId('rule')), {
      userId: uid,
      type: r.type,
      name: r.name,
      description: r.description,
      trigger: r.trigger,
      action: r.action,
      enabled: r.enabled,
      configSummary: r.configSummary,
      targetPlatforms: r.targetPlatforms,
      preferredHour: r.preferredHour,
      runs: 0,
      lastExecutedAt: '',
      lastError: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  // 5. Three Reusable Content Templates
  const starterTemplates = [
    {
      name: 'Product Release Breakdown',
      category: 'Product Launch',
      platform: 'linkedin' as PlatformId,
      tone: 'Professional' as WritingTone,
      topicTemplate: 'Announcing our latest release: [Feature Name] for [Target Role]',
      descriptionTemplate: 'Highlight the specific bottleneck removed, concrete before/after workflow, and invite technical feedback.',
      ctaPreference: 'Invite readers to share how their team handles this workflow.'
    },
    {
      name: 'Concise Tactical Thread Hook',
      category: 'Education',
      platform: 'x' as PlatformId,
      tone: 'Conversational' as WritingTone,
      topicTemplate: '3 lessons learned building [Process / System] this quarter',
      descriptionTemplate: 'Keep the opening hook crisp under 240 characters with a direct takeaway.',
      ctaPreference: 'Ask followers which trade-off they would pick.'
    },
    {
      name: 'Behind-the-Scenes Carousel Caption',
      category: 'Community',
      platform: 'instagram' as PlatformId,
      tone: 'Friendly' as WritingTone,
      topicTemplate: 'Inside our team’s weekly workflow for [Topic]',
      descriptionTemplate: 'Explain what slides 1–5 cover in a warm, clear caption suitable for saving and sharing.',
      ctaPreference: 'Encourage saving the checklist for next week.'
    }
  ];

  for (const tpl of starterTemplates) {
    batch.set(doc(db, 'templates', makeSafeId('tpl')), {
      userId: uid,
      ...tpl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  // 6. Initial Workspace Activity Event
  batch.set(doc(db, 'activityLogs', makeSafeId('act')), {
    userId: uid,
    eventType: 'post_created',
    title: 'Workspace initialized',
    detail: 'Starter posts, automation rules, brand voice defaults, and templates created.',
    platform: 'system',
    createdAt: serverTimestamp()
  });

  await batch.commit();
}

// ---------------------------------------------------------------------------
// Subscriptions (strictly auth-gated, userId-scoped, bounded with limit)
// ---------------------------------------------------------------------------

export function subscribePosts(
  uid: string,
  onData: (posts: PostRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'posts'), where('userId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items: PostRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          title: String(data.title || ''),
          content: String(data.content || ''),
          platform: data.platform as PlatformId,
          status: data.status as PostStatus,
          scheduledAt: String(data.scheduledAt || ''),
          timezone: String(data.timezone || 'UTC'),
          hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : [],
          mediaUrls: Array.isArray(data.mediaUrls) ? data.mediaUrls.map(String) : [],
          aiGenerated: Boolean(data.aiGenerated),
          publishMode: (data.publishMode || 'none') as 'none' | 'demo' | 'live',
          externalPostId: String(data.externalPostId || ''),
          errorMessage: String(data.errorMessage || ''),
          publishedAt: String(data.publishedAt || ''),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt)
        };
      });
      items.sort((a, b) => Date.parse(b.updatedAt || b.createdAt || '') - Date.parse(a.updatedAt || a.createdAt || ''));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'posts')
  );
}

export function subscribeScheduledJobs(
  uid: string,
  onData: (jobs: ScheduledJobRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'scheduledJobs'), where('userId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items: ScheduledJobRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          postId: String(data.postId),
          idempotencyKey: String(data.idempotencyKey || ''),
          platform: data.platform as PlatformId,
          scheduledFor: String(data.scheduledFor || ''),
          status: data.status,
          attempts: Number(data.attempts || 0),
          maxAttempts: Number(data.maxAttempts || 3),
          nextRetryAt: String(data.nextRetryAt || ''),
          lastError: String(data.lastError || ''),
          resultMode: (data.resultMode || 'none') as 'none' | 'demo' | 'live',
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt)
        };
      });
      items.sort((a, b) => Date.parse(a.scheduledFor) - Date.parse(b.scheduledFor));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'scheduledJobs')
  );
}

export function subscribeAutomationRules(
  uid: string,
  onData: (rules: AutomationRuleRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'automations'), where('userId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: AutomationRuleRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          type: data.type as AutomationRuleType,
          name: String(data.name || ''),
          description: String(data.description || ''),
          trigger: String(data.trigger || ''),
          action: String(data.action || ''),
          enabled: Boolean(data.enabled),
          configSummary: String(data.configSummary || ''),
          targetPlatforms: Array.isArray(data.targetPlatforms) ? (data.targetPlatforms as PlatformId[]) : [],
          preferredHour: String(data.preferredHour || '10:00'),
          runs: Number(data.runs || 0),
          lastExecutedAt: String(data.lastExecutedAt || ''),
          lastError: String(data.lastError || ''),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt)
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'automations')
  );
}

export function subscribeAutomationLogs(
  uid: string,
  onData: (logs: AutomationLogRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'automationLogs'), where('userId', '==', uid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: AutomationLogRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          ruleId: String(data.ruleId || ''),
          ruleName: String(data.ruleName || ''),
          ruleType: data.ruleType as AutomationRuleType,
          idempotencyKey: String(data.idempotencyKey || ''),
          status: data.status,
          summary: String(data.summary || ''),
          itemsAffected: Number(data.itemsAffected || 0),
          errorMessage: String(data.errorMessage || ''),
          createdAt: tsToIso(data.createdAt)
        };
      });
      items.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'automationLogs')
  );
}

export function subscribeActivityLogs(
  uid: string,
  onData: (logs: ActivityLogRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'activityLogs'), where('userId', '==', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items: ActivityLogRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          eventType: data.eventType as ActivityEventType,
          title: String(data.title || ''),
          detail: String(data.detail || ''),
          platform: data.platform,
          createdAt: tsToIso(data.createdAt)
        };
      });
      items.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'activityLogs')
  );
}

export function subscribeBrandSettings(
  uid: string,
  onData: (settings: BrandSettingsRecord | null) => void
): Unsubscribe {
  const ref = doc(db, 'brandSettings', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        userId: String(data.userId || uid),
        brandName: String(data.brandName || ''),
        brandDescription: String(data.brandDescription || ''),
        targetAudience: String(data.targetAudience || ''),
        preferredTone: (data.preferredTone || 'Professional') as WritingTone,
        writingGuidelines: String(data.writingGuidelines || ''),
        preferredLanguage: String(data.preferredLanguage || 'English'),
        brandKeywords: Array.isArray(data.brandKeywords) ? data.brandKeywords.map(String) : [],
        restrictedPhrases: Array.isArray(data.restrictedPhrases) ? data.restrictedPhrases.map(String) : [],
        defaultHashtags: Array.isArray(data.defaultHashtags) ? data.defaultHashtags.map(String) : [],
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt)
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `brandSettings/${uid}`)
  );
}

export function subscribeTemplates(
  uid: string,
  onData: (templates: ContentTemplateRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'templates'), where('userId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: ContentTemplateRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          name: String(data.name || ''),
          category: String(data.category || ''),
          platform: data.platform as PlatformId,
          tone: (data.tone || 'Professional') as WritingTone,
          topicTemplate: String(data.topicTemplate || ''),
          descriptionTemplate: String(data.descriptionTemplate || ''),
          ctaPreference: String(data.ctaPreference || ''),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt)
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'templates')
  );
}

// ---------------------------------------------------------------------------
// Mutations (Posts, Jobs, Automations, Activity, Brand, Templates)
// ---------------------------------------------------------------------------

export async function logActivity(
  uid: string,
  input: {
    eventType: ActivityEventType;
    title: string;
    detail: string;
    platform?: PlatformId | 'system';
  }
): Promise<void> {
  const id = makeSafeId('act');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      userId: uid,
      eventType: input.eventType,
      title: clampString(input.title, 160) || 'Workspace event',
      detail: clampString(input.detail, 400),
      platform: input.platform || 'system',
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createPostDoc(
  uid: string,
  input: {
    title: string;
    content: string;
    platform: PlatformId;
    status: PostStatus;
    scheduledAt: string;
    timezone: string;
    hashtags: string[];
    mediaUrls: string[];
    aiGenerated: boolean;
  }
): Promise<string> {
  const postId = makeSafeId('post');
  const path = `posts/${postId}`;
  try {
    await setDoc(doc(db, 'posts', postId), {
      userId: uid,
      title: clampString(input.title, 160),
      content: clampString(input.content, 63206),
      platform: input.platform,
      status: input.status,
      scheduledAt: clampString(input.scheduledAt, 40),
      timezone: clampString(input.timezone || 'UTC', 64),
      hashtags: clampStringList(input.hashtags, 30),
      mediaUrls: clampStringList(input.mediaUrls, 10),
      aiGenerated: Boolean(input.aiGenerated),
      publishMode: 'none',
      externalPostId: '',
      errorMessage: '',
      publishedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    if (input.status === 'scheduled' && input.scheduledAt) {
      await upsertFirestoreScheduledJob(uid, {
        postId,
        platform: input.platform,
        scheduledFor: input.scheduledAt
      });
    }

    await logActivity(uid, {
      eventType: input.status === 'scheduled' ? 'post_scheduled' : 'post_created',
      title: input.status === 'scheduled' ? `Scheduled "${input.title}"` : `Created "${input.title}"`,
      detail: `${input.platform.toUpperCase()} · Status: ${input.status}`,
      platform: input.platform
    });

    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostDoc(
  uid: string,
  postId: string,
  input: {
    title: string;
    content: string;
    platform: PlatformId;
    status: PostStatus;
    scheduledAt: string;
    timezone: string;
    hashtags: string[];
    mediaUrls: string[];
    errorMessage?: string;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      title: clampString(input.title, 160),
      content: clampString(input.content, 63206),
      platform: input.platform,
      status: input.status,
      scheduledAt: clampString(input.scheduledAt, 40),
      timezone: clampString(input.timezone || 'UTC', 64),
      hashtags: clampStringList(input.hashtags, 30),
      mediaUrls: clampStringList(input.mediaUrls, 10),
      errorMessage: clampString(input.errorMessage || '', 500),
      updatedAt: serverTimestamp()
    });

    if (input.status === 'scheduled' && input.scheduledAt) {
      await upsertFirestoreScheduledJob(uid, {
        postId,
        platform: input.platform,
        scheduledFor: input.scheduledAt
      });
    } else if (input.status === 'cancelled' || input.status === 'draft') {
      await cancelFirestoreJobsForPost(uid, postId);
    }

    await logActivity(uid, {
      eventType: input.status === 'scheduled' ? 'post_scheduled' : 'post_edited',
      title: `Updated "${input.title}"`,
      detail: `Platform: ${input.platform} · Status: ${input.status}`,
      platform: input.platform
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markPostPublishOutcome(
  uid: string,
  postId: string,
  platform: PlatformId,
  title: string,
  outcome: {
    success: boolean;
    mode: 'demo' | 'live';
    externalPostId: string;
    publishedAt: string;
    errorMessage?: string;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    if (outcome.success) {
      await updateDoc(doc(db, 'posts', postId), {
        status: 'published',
        publishMode: outcome.mode,
        externalPostId: clampString(outcome.externalPostId, 200),
        publishedAt: clampString(outcome.publishedAt, 40),
        errorMessage: '',
        updatedAt: serverTimestamp()
      });

      await completeFirestoreJobsForPost(uid, postId, outcome.mode);

      await logActivity(uid, {
        eventType: 'post_published',
        title: `Published "${title}" (${outcome.mode === 'demo' ? 'Demo Mode' : 'Live'})`,
        detail: `Ref: ${outcome.externalPostId}`,
        platform
      });
    } else {
      await updateDoc(doc(db, 'posts', postId), {
        status: 'failed',
        publishMode: outcome.mode,
        externalPostId: '',
        publishedAt: '',
        errorMessage: clampString(outcome.errorMessage || 'Publishing failed', 500),
        updatedAt: serverTimestamp()
      });

      await logActivity(uid, {
        eventType: 'publishing_failed',
        title: `Publishing failed for "${title}"`,
        detail: outcome.errorMessage || 'Unknown publishing error',
        platform
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function transitionPostStatus(
  uid: string,
  postId: string,
  platform: PlatformId,
  title: string,
  status: PostStatus,
  scheduledAt: string,
  errorMessage = ''
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      status,
      scheduledAt: clampString(scheduledAt, 40),
      errorMessage: clampString(errorMessage, 500),
      updatedAt: serverTimestamp()
    });

    if (status === 'cancelled') {
      await cancelFirestoreJobsForPost(uid, postId);
    } else if (status === 'scheduled' && scheduledAt) {
      await upsertFirestoreScheduledJob(uid, { postId, platform, scheduledFor: scheduledAt });
    }

    await logActivity(uid, {
      eventType: status === 'scheduled' ? 'post_scheduled' : 'post_edited',
      title: `${status === 'cancelled' ? 'Cancelled' : 'Updated'} "${title}"`,
      detail: `New status: ${status}`,
      platform
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePostDoc(uid: string, postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await cancelFirestoreJobsForPost(uid, postId);
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertFirestoreScheduledJob(
  uid: string,
  input: { postId: string; platform: PlatformId; scheduledFor: string }
): Promise<string> {
  const idempotencyKey = `idem_${input.postId}_${input.scheduledFor.slice(0, 16).replace(/[^0-9]/g, '')}`;
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'scheduledJobs'), where('userId', '==', uid), limit(150))
    );

    const existingForPost = existingSnap.docs.filter((d) => d.data().postId === input.postId);

    // Prevent duplicate job for identical idempotency key
    const duplicate = existingForPost.find(
      (d) => d.data().idempotencyKey === idempotencyKey && d.data().status !== 'cancelled'
    );
    if (duplicate) {
      return duplicate.id;
    }

    // Cancel stale queued jobs for the same post before adding the new time slot
    for (const stale of existingForPost) {
      const st = stale.data().status;
      if (st === 'queued' || st === 'retrying') {
        await updateDoc(stale.ref, {
          scheduledFor: String(stale.data().scheduledFor),
          status: 'cancelled',
          idempotencyKey: String(stale.data().idempotencyKey),
          lastError: 'Superseded by rescheduled time slot',
          updatedAt: serverTimestamp()
        });
      }
    }

    const jobId = makeSafeId('job');
    await setDoc(doc(db, 'scheduledJobs', jobId), {
      userId: uid,
      postId: input.postId,
      idempotencyKey,
      platform: input.platform,
      scheduledFor: clampString(input.scheduledFor, 40),
      status: 'queued',
      attempts: 0,
      maxAttempts: 3,
      nextRetryAt: '',
      lastError: '',
      resultMode: 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return jobId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'scheduledJobs');
  }
}

async function cancelFirestoreJobsForPost(uid: string, postId: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'scheduledJobs'), where('userId', '==', uid), limit(150))
    );
    for (const d of snap.docs) {
      const data = d.data();
      if (data.postId === postId && data.status !== 'completed' && data.status !== 'cancelled') {
        await updateDoc(d.ref, {
          scheduledFor: String(data.scheduledFor),
          status: 'cancelled',
          idempotencyKey: String(data.idempotencyKey),
          lastError: 'Cancelled by user',
          updatedAt: serverTimestamp()
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'scheduledJobs');
  }
}

async function completeFirestoreJobsForPost(
  uid: string,
  postId: string,
  mode: 'demo' | 'live'
): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'scheduledJobs'), where('userId', '==', uid), limit(150))
    );
    for (const d of snap.docs) {
      const data = d.data();
      if (data.postId === postId && data.status !== 'completed' && data.status !== 'cancelled') {
        await updateDoc(d.ref, {
          status: 'completed',
          attempts: Number(data.attempts || 0) + 1,
          nextRetryAt: '',
          lastError: '',
          resultMode: mode,
          updatedAt: serverTimestamp()
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'scheduledJobs');
  }
}

// ---------------------------------------------------------------------------
// Automations, Brand Settings, Templates
// ---------------------------------------------------------------------------

export async function toggleAutomationRuleDoc(ruleId: string, enabled: boolean): Promise<void> {
  const path = `automations/${ruleId}`;
  try {
    await updateDoc(doc(db, 'automations', ruleId), {
      enabled,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAutomationConfigDoc(
  ruleId: string,
  updates: {
    name: string;
    description: string;
    trigger: string;
    action: string;
    enabled: boolean;
    configSummary: string;
    targetPlatforms: PlatformId[];
    preferredHour: string;
  }
): Promise<void> {
  const path = `automations/${ruleId}`;
  try {
    await updateDoc(doc(db, 'automations', ruleId), {
      name: clampString(updates.name, 120),
      description: clampString(updates.description, 400),
      trigger: clampString(updates.trigger, 120),
      action: clampString(updates.action, 120),
      enabled: Boolean(updates.enabled),
      configSummary: clampString(updates.configSummary, 300),
      targetPlatforms: clampStringList(updates.targetPlatforms, 4),
      preferredHour: clampString(updates.preferredHour, 10),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordAutomationExecutionDoc(
  uid: string,
  rule: AutomationRuleRecord,
  outcome: {
    idempotencyKey: string;
    status: 'success' | 'failed' | 'skipped';
    summary: string;
    itemsAffected: number;
    errorMessage?: string;
  }
): Promise<void> {
  const logId = makeSafeId('alog');
  try {
    const nowIso = new Date().toISOString();
    await setDoc(doc(db, 'automationLogs', logId), {
      userId: uid,
      ruleId: rule.id,
      ruleName: clampString(rule.name, 120),
      ruleType: rule.type,
      idempotencyKey: clampString(outcome.idempotencyKey, 160),
      status: outcome.status,
      summary: clampString(outcome.summary, 500),
      itemsAffected: Math.max(0, Math.min(100, Math.round(outcome.itemsAffected))),
      errorMessage: clampString(outcome.errorMessage || '', 500),
      createdAt: serverTimestamp()
    });

    await updateDoc(doc(db, 'automations', rule.id), {
      runs: outcome.status === 'success' ? (rule.runs || 0) + 1 : rule.runs || 0,
      lastExecutedAt: nowIso,
      lastError: outcome.status === 'failed' ? clampString(outcome.errorMessage || outcome.summary, 500) : '',
      updatedAt: serverTimestamp()
    });

    await logActivity(uid, {
      eventType: 'automation_executed',
      title: `Automation: ${rule.name}`,
      detail: outcome.summary,
      platform: 'system'
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `automationLogs/${logId}`);
  }
}

export async function saveBrandSettingsDoc(
  uid: string,
  settings: Omit<BrandSettingsRecord, 'userId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `brandSettings/${uid}`;
  const ref = doc(db, 'brandSettings', uid);
  try {
    const existingSnap = await getDoc(ref);
    const sanitized = {
      brandName: clampString(settings.brandName, 120),
      brandDescription: clampString(settings.brandDescription, 1000),
      targetAudience: clampString(settings.targetAudience, 300),
      preferredTone: clampString(settings.preferredTone, 60),
      writingGuidelines: clampString(settings.writingGuidelines, 1500),
      preferredLanguage: clampString(settings.preferredLanguage, 40),
      brandKeywords: clampStringList(settings.brandKeywords, 25),
      restrictedPhrases: clampStringList(settings.restrictedPhrases, 25),
      defaultHashtags: clampStringList(settings.defaultHashtags, 20),
      updatedAt: serverTimestamp()
    };

    if (!existingSnap.exists()) {
      await setDoc(ref, {
        userId: uid,
        ...sanitized,
        createdAt: serverTimestamp()
      });
    } else {
      await updateDoc(ref, sanitized);
    }

    await logActivity(uid, {
      eventType: 'brand_updated',
      title: 'Brand voice updated',
      detail: `Saved voice guidelines for ${sanitized.brandName || 'workspace'}`,
      platform: 'system'
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveContentTemplateDoc(
  uid: string,
  input: {
    id?: string;
    name: string;
    category: string;
    platform: PlatformId;
    tone: WritingTone;
    topicTemplate: string;
    descriptionTemplate: string;
    ctaPreference: string;
  }
): Promise<string> {
  const id = input.id || makeSafeId('tpl');
  const path = `templates/${id}`;
  try {
    const payload = {
      name: clampString(input.name, 120),
      category: clampString(input.category, 60) || 'General',
      platform: input.platform,
      tone: clampString(input.tone, 60),
      topicTemplate: clampString(input.topicTemplate, 500),
      descriptionTemplate: clampString(input.descriptionTemplate, 1000),
      ctaPreference: clampString(input.ctaPreference, 200),
      updatedAt: serverTimestamp()
    };

    if (input.id) {
      await updateDoc(doc(db, 'templates', id), payload);
    } else {
      await setDoc(doc(db, 'templates', id), {
        userId: uid,
        ...payload,
        createdAt: serverTimestamp()
      });
    }

    await logActivity(uid, {
      eventType: 'template_saved',
      title: `Saved template "${payload.name}"`,
      detail: `${payload.platform} · ${payload.category}`,
      platform: payload.platform
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteContentTemplateDoc(templateId: string): Promise<void> {
  const path = `templates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'templates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
