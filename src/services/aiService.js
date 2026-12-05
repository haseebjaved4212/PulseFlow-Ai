import { apiRequest } from './apiClient';
import { PLATFORMS } from '../data/seedData';

const AI_MODE = import.meta.env.VITE_AI_MODE || 'demo';
const AI_API_URL =
  import.meta.env.VITE_AI_API_URL || 'https://api.openai.com/v1/chat/completions';
const AI_API_KEY = import.meta.env.VITE_AI_API_KEY || '';
const AI_MODEL = import.meta.env.VITE_AI_MODEL || 'gpt-4o-mini';

export function getAiModeInfo() {
  const isLive = AI_MODE === 'live' && Boolean(AI_API_KEY);
  return {
    mode: isLive ? 'live' : 'demo',
    label: isLive ? `Live API (${AI_MODEL})` : 'Demo AI Engine (Offline Ready)',
    model: isLive ? AI_MODEL : 'PulseFlow Local Generator'
  };
}

function buildHashtags(topic, platform) {
  const words = topic
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 3)
    .map((w) => `#${w.charAt(0).toUpperCase()}${w.slice(1).toLowerCase()}`);

  const defaults = {
    linkedin: ['#DigitalStrategy', '#Innovation'],
    x: ['#Tech', '#Growth'],
    instagram: ['#ContentCreator', '#DailyInspo'],
    facebook: ['#CommunityFirst', '#Updates']
  };

  return [...new Set([...words, ...(defaults[platform] || [])])].slice(0, 4);
}

function generateDemoVariants({
  topic,
  platform,
  tone,
  audience,
  includeHashtags,
  includeCta
}) {
  const cleanTopic = topic.trim();
  const audienceLine = audience.trim() ? ` for ${audience.trim()}` : '';
  const tags = includeHashtags ? `\n\n${buildHashtags(cleanTopic, platform).join(' ')}` : '';

  const ctaMap = {
    linkedin: '\n\nWhat has worked best for your team? Share your thoughts in the comments.',
    x: ' Reply with your take!',
    instagram: '\n\nSave this for later and tag a teammate who needs to see it.',
    facebook: '\n\nLet us know your experience in the comments below!'
  };
  const cta = includeCta ? ctaMap[platform] || '' : '';

  const toneOpeners = {
    Professional: `Here is a structured look at ${cleanTopic}${audienceLine}:`,
    Conversational: `Let's talk honestly about ${cleanTopic}${audienceLine}.`,
    'Bold & Punchy': `Most teams overcomplicate ${cleanTopic}. Here is the faster path${audienceLine}:`,
    Educational: `Quick breakdown of ${cleanTopic}${audienceLine} you can apply today:`,
    Witty: `Plot twist: ${cleanTopic} does not have to eat your entire afternoon.`
  };

  const opener = toneOpeners[tone] || toneOpeners.Professional;

  if (platform === 'x') {
    return [
      {
        id: `var-${Date.now()}-1`,
        label: 'Hook + Insight',
        text: `${opener} Focus on one repeatable workflow, measure weekly results, and automate the handoff.${cta}${tags}`.slice(
          0,
          PLATFORMS.x.charLimit
        )
      },
      {
        id: `var-${Date.now()}-2`,
        label: 'Concise List',
        text: `3 keys to nailing ${cleanTopic}:\n1) Keep the message sharp\n2) Batch ahead of time\n3) Review what converts.${cta}${tags}`.slice(
          0,
          PLATFORMS.x.charLimit
        )
      },
      {
        id: `var-${Date.now()}-3`,
        label: 'Question Led',
        text: `Still handling ${cleanTopic} manually? Switching to a structured schedule frees hours every week${audienceLine}.${cta}${tags}`.slice(
          0,
          PLATFORMS.x.charLimit
        )
      }
    ];
  }

  return [
    {
      id: `var-${Date.now()}-1`,
      label: 'Story & Value',
      text: `${opener}\n\n1. Start with a clear goal tailored${audienceLine || ' to your audience'}.\n2. Keep copy concise, scannable, and aligned with your brand voice.\n3. Schedule consistently so engagement compounds week after week.${cta}${tags}`
    },
    {
      id: `var-${Date.now()}-2`,
      label: 'Actionable Playbook',
      text: `Want better momentum with ${cleanTopic}?\n\nInstead of starting from a blank page every morning, turn one core idea into platform-ready posts, map them onto a weekly calendar, and let automation handle the repetitive publishing steps.${cta}${tags}`
    },
    {
      id: `var-${Date.now()}-3`,
      label: 'Short & Direct',
      text: `${cleanTopic} works best when clarity meets consistency${audienceLine}. Draft with intent, test two hooks, and refine based on real audience feedback.${cta}${tags}`
    }
  ];
}

/**
 * Generates 3 social media copy variants using either a configured
 * OpenAI-compatible endpoint or the built-in Demo AI engine.
 */
export async function generateSocialCopy(params) {
  const { mode } = getAiModeInfo();

  if (mode === 'live') {
    const platformMeta = PLATFORMS[params.platform] || PLATFORMS.linkedin;
    const systemPrompt =
      'You are an expert social media copywriter. Return valid JSON with a "variants" array of 3 objects: { "label": string, "text": string }. Respect the platform character limit.';
    const userPrompt = JSON.stringify({
      topic: params.topic,
      platform: platformMeta.label,
      charLimit: platformMeta.charLimit,
      tone: params.tone,
      audience: params.audience || 'General audience',
      includeHashtags: params.includeHashtags,
      includeCta: params.includeCta
    });

    const response = await apiRequest(AI_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`
      },
      body: {
        model: AI_MODEL,
        temperature: 0.75,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      }
    });

    const raw = response?.choices?.[0]?.message?.content;
    const parsed = JSON.parse(raw);
    return (parsed.variants || []).map((item, idx) => ({
      id: `var-${Date.now()}-${idx + 1}`,
      label: item.label || `Variant ${idx + 1}`,
      text: item.text || ''
    }));
  }

  // Simulate realistic API latency in Demo Mode
  await new Promise((resolve) => setTimeout(resolve, 650));
  return generateDemoVariants(params);
}
