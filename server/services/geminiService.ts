import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'node:crypto';
import {
  PLATFORMS,
  type AiCopyVariation,
  type BrandSettingsRecord,
  type PlatformId
} from '../../src/types/domain';

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 28000;

export class AiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = 'AI_GENERATION_FAILED') {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface GenerateCopyInput {
  topic: string;
  description?: string;
  platform: PlatformId;
  audience?: string;
  tone: string;
  contentType?: string;
  language?: string;
  keywords?: string[];
  ctaPreference?: string;
  hashtagPreference?: 'none' | 'minimal' | 'standard';
  brandSettings?: Partial<BrandSettingsRecord> | null;
}

export interface RegenerateVariantInput extends GenerateCopyInput {
  existingTexts: string[];
  angleHint?: string;
}

export interface RepurposeInput {
  sourceTitle: string;
  sourceContent: string;
  sourcePlatform: PlatformId;
  targetPlatforms: PlatformId[];
  brandSettings?: Partial<BrandSettingsRecord> | null;
}

export interface HashtagSuggestionInput {
  topic: string;
  content: string;
  platform: PlatformId;
  brandSettings?: Partial<BrandSettingsRecord> | null;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new AiServiceError(
          'The AI generation request timed out. Please try again with a more concise brief.',
          504,
          'AI_TIMEOUT'
        )
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapGeminiError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new AiServiceError(
      'Gemini API rate limit or quota reached. Please wait a moment or check your API plan in Settings > Secrets.',
      429,
      'AI_RATE_LIMITED'
    );
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return new AiServiceError(
      'Gemini API credentials were rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
      403,
      'AI_AUTH_ERROR'
    );
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return new AiServiceError(
      'Configured Gemini model could not be reached. Please try again shortly.',
      502,
      'AI_MODEL_ERROR'
    );
  }
  return new AiServiceError(
    'Unable to generate AI content right now. Please try again shortly.',
    502,
    'AI_UPSTREAM_ERROR'
  );
}

export function buildBrandContextPrompt(brand?: Partial<BrandSettingsRecord> | null): string {
  if (!brand) return 'No custom brand profile configured.';
  const lines: string[] = [];
  if (brand.brandName) lines.push(`Brand Name: ${brand.brandName}`);
  if (brand.brandDescription) lines.push(`Brand Positioning: ${brand.brandDescription}`);
  if (brand.targetAudience) lines.push(`Default Audience: ${brand.targetAudience}`);
  if (brand.preferredTone) lines.push(`Default Tone: ${brand.preferredTone}`);
  if (brand.writingGuidelines) lines.push(`Writing Guidelines: ${brand.writingGuidelines}`);
  if (brand.brandKeywords?.length) lines.push(`Preferred Keywords: ${brand.brandKeywords.join(', ')}`);
  if (brand.restrictedPhrases?.length) {
    lines.push(`Strictly Forbidden Phrases (NEVER use): ${brand.restrictedPhrases.join(', ')}`);
  }
  if (brand.defaultHashtags?.length) {
    lines.push(`Optional Default Brand Hashtags: ${brand.defaultHashtags.join(' ')}`);
  }
  return lines.length ? lines.join('\n') : 'No custom brand profile configured.';
}

export function normalizeHashtags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of tags) {
    if (typeof item !== 'string') continue;
    const stripped = item.trim().replace(/^#+/, '').replace(/[^a-zA-Z0-9_]/g, '');
    if (!stripped) continue;
    const formatted = `#${stripped}`;
    const key = formatted.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      clean.push(formatted);
    }
    if (clean.length >= 10) break;
  }
  return clean;
}

export function validateAndFormatVariation(
  raw: { angle?: unknown; headline?: unknown; text?: unknown; hashtags?: unknown; cta?: unknown },
  platform: PlatformId,
  index: number
): AiCopyVariation {
  const meta = PLATFORMS[platform];
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  const headline = typeof raw.headline === 'string' ? raw.headline.trim() : '';
  const cta = typeof raw.cta === 'string' ? raw.cta.trim() : '';
  const angle = typeof raw.angle === 'string' && raw.angle.trim() ? raw.angle.trim() : `Angle ${index + 1}`;
  const hashtags = normalizeHashtags(raw.hashtags);
  const charCount = text.length;

  return {
    id: `var-${crypto.randomUUID().slice(0, 8)}`,
    angle,
    headline,
    text,
    hashtags,
    cta,
    charCount,
    charLimit: meta.charLimit,
    isWithinLimit: charCount > 0 && charCount <= meta.charLimit,
    platform
  };
}

export function ensureDistinctVariations(variations: AiCopyVariation[]): AiCopyVariation[] {
  const seen = new Set<string>();
  const distinct: AiCopyVariation[] = [];
  for (const v of variations) {
    const normalized = v.text.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    distinct.push(v);
  }
  return distinct;
}

export async function generateSocialCopy(input: GenerateCopyInput): Promise<{
  variations: AiCopyVariation[];
  model: string;
}> {
  const platformMeta = PLATFORMS[input.platform];
  if (!platformMeta) {
    throw new AiServiceError('Unsupported social media platform.', 400, 'INVALID_PLATFORM');
  }
  if (!input.topic.trim()) {
    throw new AiServiceError('Content topic is required.', 400, 'EMPTY_TOPIC');
  }

  const ai = createGeminiClient();
  const hashtagRule =
    input.hashtagPreference === 'none'
      ? 'Return an empty hashtags array and do not include hashtags in the body text.'
      : input.hashtagPreference === 'minimal'
        ? 'Include 2 concise, relevant hashtags.'
        : 'Include 3 to 5 specific, non-generic hashtags.';

  const systemInstruction = [
    'You are an editorial social media copywriter crafting natural, credible, human-sounding posts for commercial brands.',
    'STRICT QUALITY RULES:',
    '- Avoid clichés, hollow hype words ("revolutionize", "game-changer", "unlock the power of", "delve into"), excessive emojis, and unnatural marketing fluff.',
    '- Write three genuinely distinct variations with different structural angles (e.g., Observational Hook, Practical Breakdown, Direct Story/Question). Never repeat sentences across variations.',
    `- Respect the ${platformMeta.label} strict character limit of ${platformMeta.charLimit} characters for the main post body text.`,
    '- Never include restricted phrases from the brand profile.',
    '- Return valid JSON matching the requested schema.'
  ].join('\n');

  const prompt = [
    `Target Platform: ${platformMeta.label} (Max ${platformMeta.charLimit} characters)`,
    `Topic: ${input.topic.trim()}`,
    input.description?.trim() ? `Additional Context: ${input.description.trim()}` : '',
    `Writing Tone: ${input.tone}`,
    input.contentType ? `Content Type: ${input.contentType}` : '',
    `Language: ${input.language || 'English'}`,
    input.audience?.trim() ? `Target Audience: ${input.audience.trim()}` : '',
    input.keywords?.length ? `Keywords to weave in naturally: ${input.keywords.join(', ')}` : '',
    input.ctaPreference?.trim() ? `CTA Preference: ${input.ctaPreference.trim()}` : 'Include a natural, non-pushy CTA.',
    `Hashtag Guidance: ${hashtagRule}`,
    '',
    'Brand Profile Context:',
    buildBrandContextPrompt(input.brandSettings)
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              variations: {
                type: Type.ARRAY,
                description: 'Exactly 3 distinct social media post variations.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    angle: { type: Type.STRING, description: 'Short label describing the angle (2-4 words).' },
                    headline: { type: Type.STRING, description: 'Concise hook or headline for the post.' },
                    text: {
                      type: Type.STRING,
                      description: `Complete ready-to-publish post body within ${platformMeta.charLimit} characters.`
                    },
                    hashtags: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING }
                    },
                    cta: { type: Type.STRING, description: 'Suggested call to action.' }
                  },
                  required: ['angle', 'headline', 'text', 'hashtags', 'cta']
                }
              }
            },
            required: ['variations']
          }
        }
      }),
      REQUEST_TIMEOUT_MS
    );

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new AiServiceError('Gemini returned an empty response. Please try again.', 502, 'AI_EMPTY_RESPONSE');
    }

    let parsed: { variations?: unknown[] };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new AiServiceError('Gemini returned malformed JSON. Please retry.', 502, 'AI_MALFORMED_JSON');
    }

    if (!Array.isArray(parsed.variations) || parsed.variations.length === 0) {
      throw new AiServiceError('Gemini did not return valid variations. Please retry.', 502, 'AI_INVALID_SCHEMA');
    }

    const formatted = parsed.variations.map((item, idx) =>
      validateAndFormatVariation((item || {}) as Record<string, unknown>, input.platform, idx)
    );
    const distinct = ensureDistinctVariations(formatted);

    if (distinct.length < 3) {
      throw new AiServiceError(
        'AI returned duplicate or incomplete variations. Please refine your topic and regenerate.',
        502,
        'AI_DUPLICATE_VARIATIONS'
      );
    }

    return {
      variations: distinct.slice(0, 3),
      model: DEFAULT_MODEL
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function regenerateSingleVariant(input: RegenerateVariantInput): Promise<{
  variation: AiCopyVariation;
  model: string;
}> {
  const platformMeta = PLATFORMS[input.platform];
  const ai = createGeminiClient();

  const systemInstruction = [
    'You are an editorial social media copywriter.',
    `Generate ONE fresh, distinct ${platformMeta.label} post variation that differs substantially in structure and hook from the existing drafts.`,
    `Strictly obey the ${platformMeta.charLimit} character limit.`,
    'Avoid generic AI filler language and clichés.'
  ].join('\n');

  const prompt = [
    `Topic: ${input.topic.trim()}`,
    input.description?.trim() ? `Context: ${input.description.trim()}` : '',
    `Tone: ${input.tone}`,
    input.contentType ? `Content Type: ${input.contentType}` : '',
    `Language: ${input.language || 'English'}`,
    input.audience?.trim() ? `Audience: ${input.audience.trim()}` : '',
    input.angleHint ? `Desired fresh angle: ${input.angleHint}` : '',
    '',
    'Existing variations to avoid repeating:',
    ...input.existingTexts.slice(0, 3).map((t, i) => `Existing ${i + 1}: ${t.slice(0, 220)}`),
    '',
    'Brand Profile Context:',
    buildBrandContextPrompt(input.brandSettings)
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              angle: { type: Type.STRING },
              headline: { type: Type.STRING },
              text: { type: Type.STRING },
              hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
              cta: { type: Type.STRING }
            },
            required: ['angle', 'headline', 'text', 'hashtags', 'cta']
          }
        }
      }),
      REQUEST_TIMEOUT_MS
    );

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new AiServiceError('Empty response from Gemini.', 502, 'AI_EMPTY_RESPONSE');
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const variation = validateAndFormatVariation(parsed, input.platform, 0);
    if (!variation.text) {
      throw new AiServiceError('Regenerated variation was empty.', 502, 'AI_INVALID_SCHEMA');
    }
    return { variation, model: DEFAULT_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function repurposePostCopy(input: RepurposeInput): Promise<{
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
  const validTargets = input.targetPlatforms.filter((p) => p !== input.sourcePlatform && Boolean(PLATFORMS[p]));
  if (validTargets.length === 0) {
    throw new AiServiceError('Select at least one target platform different from the source.', 400, 'INVALID_TARGETS');
  }

  const ai = createGeminiClient();
  const targetsSpec = validTargets
    .map((p) => `- ${p} (${PLATFORMS[p].label}, max ${PLATFORMS[p].charLimit} chars)`)
    .join('\n');

  const prompt = [
    `Source Platform: ${PLATFORMS[input.sourcePlatform].label}`,
    `Source Title: ${input.sourceTitle}`,
    `Source Content:\n${input.sourceContent}`,
    '',
    'Adapt this source post into native, tailored drafts for each of these target platforms:',
    targetsSpec,
    '',
    'Brand Profile Context:',
    buildBrandContextPrompt(input.brandSettings)
  ].join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a cross-channel social strategist. Adapt source copy authentically for each target platform format and character limit without clichés.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              adaptations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    platform: { type: Type.STRING },
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    hashtags: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ['platform', 'title', 'content', 'hashtags']
                }
              }
            },
            required: ['adaptations']
          }
        }
      }),
      REQUEST_TIMEOUT_MS
    );

    const rawText = response.text?.trim();
    if (!rawText) throw new AiServiceError('Empty repurposing response from Gemini.', 502, 'AI_EMPTY_RESPONSE');

    const parsed = JSON.parse(rawText) as {
      adaptations?: Array<{ platform?: string; title?: string; content?: string; hashtags?: unknown }>;
    };

    const items = (parsed.adaptations || [])
      .filter((item): item is { platform: PlatformId; title: string; content: string; hashtags: unknown } => {
        return typeof item.platform === 'string' && validTargets.includes(item.platform as PlatformId);
      })
      .map((item) => {
        const meta = PLATFORMS[item.platform];
        const content = (item.content || '').trim();
        return {
          platform: item.platform,
          title: (item.title || `${input.sourceTitle} (${meta.label})`).trim().slice(0, 140),
          content,
          hashtags: normalizeHashtags(item.hashtags),
          charCount: content.length,
          charLimit: meta.charLimit,
          isWithinLimit: content.length > 0 && content.length <= meta.charLimit
        };
      });

    if (items.length === 0) {
      throw new AiServiceError('No valid repurposed adaptations returned by Gemini.', 502, 'AI_INVALID_SCHEMA');
    }

    return { repurposed: items, model: DEFAULT_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function suggestHashtags(input: HashtagSuggestionInput): Promise<{
  hashtags: Array<{ tag: string; rationale: string }>;
  model: string;
}> {
  const ai = createGeminiClient();
  const meta = PLATFORMS[input.platform];

  const prompt = [
    `Platform: ${meta.label}`,
    `Topic: ${input.topic}`,
    `Post Copy:\n${input.content}`,
    '',
    'Brand Context:',
    buildBrandContextPrompt(input.brandSettings),
    '',
    'Suggest 6 specific, high-signal, non-spammy hashtags tailored to this post and platform.'
  ].join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            'Return specific, niche-relevant social media hashtags with a brief 1-sentence rationale for each. Avoid overly generic spam tags.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hashtags: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tag: { type: Type.STRING },
                    rationale: { type: Type.STRING }
                  },
                  required: ['tag', 'rationale']
                }
              }
            },
            required: ['hashtags']
          }
        }
      }),
      REQUEST_TIMEOUT_MS
    );

    const rawText = response.text?.trim();
    if (!rawText) throw new AiServiceError('Empty hashtag response from Gemini.', 502, 'AI_EMPTY_RESPONSE');

    const parsed = JSON.parse(rawText) as {
      hashtags?: Array<{ tag?: string; rationale?: string }>;
    };

    const seen = new Set<string>();
    const results: Array<{ tag: string; rationale: string }> = [];
    for (const row of parsed.hashtags || []) {
      const cleaned = normalizeHashtags([row.tag])[0];
      if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
      seen.add(cleaned.toLowerCase());
      results.push({
        tag: cleaned,
        rationale: typeof row.rationale === 'string' ? row.rationale.trim() : 'Topic relevance'
      });
    }

    if (results.length === 0) {
      throw new AiServiceError('No valid hashtags were generated.', 502, 'AI_INVALID_SCHEMA');
    }

    return { hashtags: results.slice(0, 8), model: DEFAULT_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}
