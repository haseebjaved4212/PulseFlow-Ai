import crypto from 'node:crypto';
import { PLATFORMS, type PlatformAdapterStatus, type PlatformId } from '../../src/types/domain';

export interface PublishRequestPayload {
  postId: string;
  platform: PlatformId;
  title: string;
  content: string;
  mediaUrls?: string[];
}

export interface PublishOutcome {
  success: boolean;
  mode: 'live' | 'demo';
  externalPostId: string;
  publishedAt: string;
  message: string;
  transientFailure?: boolean;
}

interface AdapterConfigCheck {
  id: PlatformId;
  apiStandard: string;
  oauthFlow: string;
  requiredEnvVars: string[];
  approvalRequirements: string;
}

const ADAPTER_SPECS: AdapterConfigCheck[] = [
  {
    id: 'linkedin',
    apiStandard: 'LinkedIn Posts API (REST v2 / ugcPosts)',
    oauthFlow: 'OAuth 2.0 3-legged Authorization Code Flow (w_member_social or w_organization_social)',
    requiredEnvVars: ['LINKEDIN_ACCESS_TOKEN', 'LINKEDIN_AUTHOR_URN'],
    approvalRequirements: 'LinkedIn Developer App with Share on LinkedIn or Marketing Developer Platform approval.'
  },
  {
    id: 'instagram',
    apiStandard: 'Meta Instagram Graph API (Media Container + Publish)',
    oauthFlow: 'Meta OAuth 2.0 (instagram_basic, instagram_content_publish, pages_show_list)',
    requiredEnvVars: ['META_ACCESS_TOKEN', 'META_INSTAGRAM_ACCOUNT_ID'],
    approvalRequirements: 'Instagram Professional account linked to a Facebook Page plus Meta App Review for instagram_content_publish.'
  },
  {
    id: 'facebook',
    apiStandard: 'Meta Graph API (Page Feed Endpoint)',
    oauthFlow: 'Meta OAuth 2.0 (pages_manage_posts, pages_read_engagement)',
    requiredEnvVars: ['META_ACCESS_TOKEN', 'META_FACEBOOK_PAGE_ID'],
    approvalRequirements: 'Meta App Review for Page publishing permissions and long-lived Page Access Token.'
  },
  {
    id: 'x',
    apiStandard: 'X API v2 (POST /2/tweets)',
    oauthFlow: 'OAuth 2.0 Authorization Code with PKCE (tweet.read, tweet.write, users.read, offline.access)',
    requiredEnvVars: ['X_ACCESS_TOKEN'],
    approvalRequirements: 'X Developer Portal App with Read and Write permissions on Basic tier or higher.'
  }
];

function getMissingEnvVars(vars: string[]): string[] {
  return vars.filter((name) => !process.env[name]?.trim());
}

export function getPlatformAdapterStatuses(): PlatformAdapterStatus[] {
  return ADAPTER_SPECS.map((spec) => {
    const missingEnvVars = getMissingEnvVars(spec.requiredEnvVars);
    const connected = missingEnvVars.length === 0;
    return {
      id: spec.id,
      label: PLATFORMS[spec.id].label,
      connected,
      mode: connected ? 'live' : 'demo',
      apiStandard: spec.apiStandard,
      oauthFlow: spec.oauthFlow,
      requiredEnvVars: spec.requiredEnvVars,
      missingEnvVars,
      approvalRequirements: spec.approvalRequirements,
      analyticsConnected: false,
      charLimit: PLATFORMS[spec.id].charLimit
    };
  });
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function publishLinkedInLive(payload: PublishRequestPayload): Promise<PublishOutcome> {
  const token = process.env.LINKEDIN_ACCESS_TOKEN!.trim();
  const authorUrn = process.env.LINKEDIN_AUTHOR_URN!.trim();

  const response = await fetchWithTimeout('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0'
    },
    body: JSON.stringify({
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: payload.content },
          shareMediaCategory: 'NONE'
        }
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' }
    })
  });

  if (!response.ok) {
    const isTransient = response.status === 429 || response.status >= 500;
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: `LinkedIn API rejected the publish request (HTTP ${response.status}).`,
      transientFailure: isTransient
    };
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string };
  return {
    success: true,
    mode: 'live',
    externalPostId: data.id || response.headers.get('x-restli-id') || `li-${crypto.randomUUID().slice(0, 8)}`,
    publishedAt: new Date().toISOString(),
    message: 'Published directly to LinkedIn via official UGC Posts API.'
  };
}

async function publishFacebookLive(payload: PublishRequestPayload): Promise<PublishOutcome> {
  const token = process.env.META_ACCESS_TOKEN!.trim();
  const pageId = process.env.META_FACEBOOK_PAGE_ID!.trim();

  const response = await fetchWithTimeout(`https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/feed`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ message: payload.content })
  });

  if (!response.ok) {
    const isTransient = response.status === 429 || response.status >= 500;
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: `Meta Graph API (Facebook) rejected the publish request (HTTP ${response.status}).`,
      transientFailure: isTransient
    };
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string };
  return {
    success: true,
    mode: 'live',
    externalPostId: data.id || `fb-${crypto.randomUUID().slice(0, 8)}`,
    publishedAt: new Date().toISOString(),
    message: 'Published directly to Facebook Page via Meta Graph API.'
  };
}

async function publishInstagramLive(payload: PublishRequestPayload): Promise<PublishOutcome> {
  const token = process.env.META_ACCESS_TOKEN!.trim();
  const igAccountId = process.env.META_INSTAGRAM_ACCOUNT_ID!.trim();
  const imageUrl = payload.mediaUrls?.find((u) => /^https:\/\//i.test(u));

  if (!imageUrl) {
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: 'Instagram Graph API requires at least one public HTTPS media URL to publish a feed container.',
      transientFailure: false
    };
  }

  const createRes = await fetchWithTimeout(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(igAccountId)}/media`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ image_url: imageUrl, caption: payload.content })
    }
  );

  if (!createRes.ok) {
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: `Instagram container creation failed (HTTP ${createRes.status}).`,
      transientFailure: createRes.status === 429 || createRes.status >= 500
    };
  }

  const container = (await createRes.json().catch(() => ({}))) as { id?: string };
  if (!container.id) {
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: 'Instagram Graph API did not return a container ID.',
      transientFailure: false
    };
  }

  const publishRes = await fetchWithTimeout(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(igAccountId)}/media_publish`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ creation_id: container.id })
    }
  );

  if (!publishRes.ok) {
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: `Instagram media publish failed (HTTP ${publishRes.status}).`,
      transientFailure: publishRes.status === 429 || publishRes.status >= 500
    };
  }

  const pubData = (await publishRes.json().catch(() => ({}))) as { id?: string };
  return {
    success: true,
    mode: 'live',
    externalPostId: pubData.id || container.id,
    publishedAt: new Date().toISOString(),
    message: 'Published directly to Instagram via Meta Graph API.'
  };
}

async function publishXLive(payload: PublishRequestPayload): Promise<PublishOutcome> {
  const token = process.env.X_ACCESS_TOKEN!.trim();

  const response = await fetchWithTimeout('https://api.x.com/2/tweets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text: payload.content })
  });

  if (!response.ok) {
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: `X API v2 rejected the publish request (HTTP ${response.status}).`,
      transientFailure: response.status === 429 || response.status >= 500
    };
  }

  const data = (await response.json().catch(() => ({}))) as { data?: { id?: string } };
  return {
    success: true,
    mode: 'live',
    externalPostId: data.data?.id || `x-${crypto.randomUUID().slice(0, 8)}`,
    publishedAt: new Date().toISOString(),
    message: 'Published directly to X via official API v2.'
  };
}

export async function publishToPlatform(payload: PublishRequestPayload): Promise<PublishOutcome> {
  const meta = PLATFORMS[payload.platform];
  if (!meta) {
    return {
      success: false,
      mode: 'demo',
      externalPostId: '',
      publishedAt: '',
      message: 'Unsupported platform.',
      transientFailure: false
    };
  }

  if (!payload.content.trim()) {
    return {
      success: false,
      mode: 'demo',
      externalPostId: '',
      publishedAt: '',
      message: 'Cannot publish empty content.',
      transientFailure: false
    };
  }

  if (payload.content.length > meta.charLimit) {
    return {
      success: false,
      mode: 'demo',
      externalPostId: '',
      publishedAt: '',
      message: `Content exceeds ${meta.label} character limit of ${meta.charLimit}.`,
      transientFailure: false
    };
  }

  const status = getPlatformAdapterStatuses().find((s) => s.id === payload.platform);
  if (!status?.connected) {
    // Explicitly labeled Demo Publishing Mode: never claims external social account publication
    return {
      success: true,
      mode: 'demo',
      externalPostId: `demo-${payload.platform}-${crypto.randomUUID().slice(0, 8)}`,
      publishedAt: new Date().toISOString(),
      message: `Demo Publishing Mode completed for ${meta.label}. No external social account was posted to because ${status?.missingEnvVars.join(', ')} are not configured.`
    };
  }

  try {
    switch (payload.platform) {
      case 'linkedin':
        return await publishLinkedInLive(payload);
      case 'facebook':
        return await publishFacebookLive(payload);
      case 'instagram':
        return await publishInstagramLive(payload);
      case 'x':
        return await publishXLive(payload);
    }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      success: false,
      mode: 'live',
      externalPostId: '',
      publishedAt: '',
      message: isAbort
        ? `${meta.label} API request timed out.`
        : `${meta.label} API network error occurred.`,
      transientFailure: true
    };
  }
}
