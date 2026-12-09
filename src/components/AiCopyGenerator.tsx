import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  Copy,
  FilePlus2,
  RefreshCw,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  CONTENT_TYPES,
  LANGUAGES,
  PLATFORM_LIST,
  PLATFORMS,
  WRITING_TONES,
  type AiCopyVariation,
  type BrandSettingsRecord,
  type ContentTemplateRecord,
  type PlatformId,
  type WritingTone
} from '../types/domain';
import { generateAiVariations, regenerateAiVariation } from '../services/api';

interface AiCopyGeneratorProps {
  brandSettings: BrandSettingsRecord | null;
  templates: ContentTemplateRecord[];
  onSaveDraftFromAi: (payload: {
    title: string;
    platform: PlatformId;
    content: string;
    hashtags: string[];
  }) => Promise<void>;
  onScheduleFromAi: (payload: {
    title: string;
    platform: PlatformId;
    content: string;
    hashtags: string[];
  }) => void;
  onLogAiGeneration: (platform: PlatformId, topic: string, count: number) => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function AiCopyGenerator({
  brandSettings,
  templates,
  onSaveDraftFromAi,
  onScheduleFromAi,
  onLogAiGeneration,
  onNotify
}: AiCopyGeneratorProps) {
  const [platform, setPlatform] = useState<PlatformId>('linkedin');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState(brandSettings?.targetAudience || '');
  const [tone, setTone] = useState<WritingTone>(brandSettings?.preferredTone || 'Professional');
  const [contentType, setContentType] = useState<string>(CONTENT_TYPES[0]);
  const [language, setLanguage] = useState<string>(brandSettings?.preferredLanguage || 'English');
  const [keywordsText, setKeywordsText] = useState('');
  const [ctaPreference, setCtaPreference] = useState('');
  const [hashtagPreference, setHashtagPreference] = useState<'none' | 'minimal' | 'standard'>('standard');

  const [variations, setVariations] = useState<AiCopyVariation[]>([]);
  const [loading, setLoading] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastModel, setLastModel] = useState('');

  const activePlatform = PLATFORMS[platform];

  const parseKeywords = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);

  const applyTemplate = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setPlatform(tpl.platform);
    setTone(tpl.tone);
    setTopic(tpl.topicTemplate);
    setDescription(tpl.descriptionTemplate);
    setCtaPreference(tpl.ctaPreference);
    onNotify(`Loaded template "${tpl.name}".`, 'info');
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (topic.trim().length < 3) {
      setError('Enter a content topic of at least 3 characters before generating.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await generateAiVariations({
        topic: topic.trim(),
        description: description.trim(),
        platform,
        audience: audience.trim(),
        tone,
        contentType,
        language,
        keywords: parseKeywords(keywordsText),
        ctaPreference: ctaPreference.trim(),
        hashtagPreference,
        brandSettings
      });

      setVariations(result.variations);
      setLastModel(result.model);
      await onLogAiGeneration(platform, topic.trim(), result.variations.length);
      onNotify(`Generated ${result.variations.length} ${activePlatform.label} variations with Gemini.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI copy. Please try again.';
      setError(msg);
      onNotify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateSingle = async (target: AiCopyVariation) => {
    if (!topic.trim()) return;
    setRegeneratingId(target.id);
    setError('');
    try {
      const result = await regenerateAiVariation({
        topic: topic.trim(),
        description: description.trim(),
        platform,
        audience: audience.trim(),
        tone,
        contentType,
        language,
        keywords: parseKeywords(keywordsText),
        ctaPreference: ctaPreference.trim(),
        hashtagPreference,
        brandSettings,
        existingTexts: variations.map((v) => v.text),
        angleHint: `Alternative to "${target.angle}"`
      });

      setVariations((prev) => prev.map((v) => (v.id === target.id ? result.variation : v)));
      await onLogAiGeneration(platform, `${topic.trim()} (Regenerate)`, 1);
      onNotify('Regenerated variation with a fresh angle.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to regenerate variation.';
      setError(msg);
      onNotify(msg, 'error');
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleUpdateVariationText = (id: string, nextText: string) => {
    setVariations((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              text: nextText,
              charCount: nextText.length,
              isWithinLimit: nextText.trim().length > 0 && nextText.length <= v.charLimit
            }
          : v
      )
    );
  };

  const handleDeleteVariation = (id: string) => {
    setVariations((prev) => prev.filter((v) => v.id !== id));
    onNotify('Variation removed from workspace.', 'info');
  };

  const handleCopy = async (variation: AiCopyVariation) => {
    const fullText = [
      variation.text,
      variation.hashtags.length ? variation.hashtags.join(' ') : ''
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedId(variation.id);
      setTimeout(() => setCopiedId(null), 1600);
      onNotify('Copied variation to clipboard.', 'success');
    } catch {
      onNotify('Clipboard access blocked. Please select and copy the text manually.', 'error');
    }
  };

  const buildCombinedCopy = (variation: AiCopyVariation): string => {
    const hasInlineTags = variation.hashtags.every((t) => variation.text.includes(t));
    if (!variation.hashtags.length || hasInlineTags) return variation.text.trim();
    const candidate = `${variation.text.trim()}\n\n${variation.hashtags.join(' ')}`;
    return candidate.length <= variation.charLimit ? candidate : variation.text.trim();
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Brief Form */}
      <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold">Content Brief</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Server-side Gemini generation
              {brandSettings?.brandName ? ` · Brand: ${brandSettings.brandName}` : ''}
            </p>
          </div>
          {templates.length > 0 && (
            <select
              aria-label="Load saved template"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyTemplate(e.target.value);
                e.target.value = '';
              }}
              className="px-2.5 py-1.5 rounded-md text-xs border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-700 dark:text-slate-300"
            >
              <option value="">Load template...</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Target Platform
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2" role="group" aria-label="Target platform">
              {PLATFORM_LIST.map((p) => {
                const selected = platform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    aria-pressed={selected}
                    className={`px-3 py-2 rounded-md text-xs font-medium border text-left flex items-center justify-between transition-colors ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]'
                    }`}
                  >
                    <span className="truncate">{p.label}</span>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      {p.charLimit.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="ai-topic-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Content Topic
            </label>
            <input
              id="ai-topic-input"
              type="text"
              required
              maxLength={500}
              placeholder="e.g., Launching our visual weekly publishing calendar for remote content teams"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            />
          </div>

          <div>
            <label htmlFor="ai-desc-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Content Description &amp; Key Points
            </label>
            <textarea
              id="ai-desc-input"
              rows={3}
              maxLength={1500}
              placeholder="Key facts, customer pain point, product proof, or angle to emphasize..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-tone-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Writing Tone
              </label>
              <select
                id="ai-tone-select"
                value={tone}
                onChange={(e) => setTone(e.target.value as WritingTone)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
              >
                {WRITING_TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ai-type-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Content Type
              </label>
              <select
                id="ai-type-select"
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
              >
                {CONTENT_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-audience-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Audience
              </label>
              <input
                id="ai-audience-input"
                type="text"
                maxLength={300}
                placeholder="e.g., B2B SaaS founders, marketing leads"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
              />
            </div>

            <div>
              <label htmlFor="ai-language-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Language
              </label>
              <select
                id="ai-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-keywords-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Keywords (comma separated)
              </label>
              <input
                id="ai-keywords-input"
                type="text"
                placeholder="editorial calendar, workflow"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
              />
            </div>

            <div>
              <label htmlFor="ai-hashtags-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Hashtag Preference
              </label>
              <select
                id="ai-hashtags-select"
                value={hashtagPreference}
                onChange={(e) => setHashtagPreference(e.target.value as 'none' | 'minimal' | 'standard')}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
              >
                <option value="standard">Standard (3–5 tags)</option>
                <option value="minimal">Minimal (1–2 tags)</option>
                <option value="none">No hashtags</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ai-cta-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Call-to-Action Preference
            </label>
            <input
              id="ai-cta-input"
              type="text"
              maxLength={250}
              placeholder="e.g., Ask readers to share their approval bottleneck in the comments"
              value={ctaPreference}
              onChange={(e) => setCtaPreference(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{loading ? 'Generating 3 Variations...' : 'Generate 3 Copy Variations'}</span>
          </button>
        </form>
      </section>

      {/* Right: Generated Variations */}
      <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#222631]">
          <div>
            <h2 className="font-display text-base font-semibold">Generated Variations</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activePlatform.label} limit: <span className="font-mono-tabular">{activePlatform.charLimit.toLocaleString()}</span> chars
              {lastModel ? ` · Model: ${lastModel}` : ''}
            </p>
          </div>
          {variations.length > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={(e) => void handleGenerate(e)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Regenerate All</span>
            </button>
          )}
        </div>

        {loading && variations.length === 0 ? (
          <div className="space-y-4" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-44 rounded-md border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] animate-pulse"
              />
            ))}
          </div>
        ) : variations.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Ready to generate platform-tailored copy
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Fill in your topic, audience, and tone on the left. PulseFlow AI sends a structured prompt incorporating your Brand Settings to Gemini and returns three distinct, editable variations.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#222631]">
            {variations.map((v, idx) => {
              const isRegen = regeneratingId === v.id;
              return (
                <article key={v.id} className="py-5 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-[#F4F4F6]">
                        0{idx + 1}. {v.angle}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span
                        className={
                          v.isWithinLimit
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : 'text-red-500 font-semibold'
                        }
                      >
                        {v.isWithinLimit ? `${PLATFORMS[v.platform].label} compatible` : 'Exceeds limit'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-mono-tabular">
                      <span className={v.isWithinLimit ? 'text-slate-500 dark:text-slate-400' : 'text-red-500 font-semibold'}>
                        {v.charCount} / {v.charLimit}
                      </span>
                      <button
                        type="button"
                        disabled={isRegen}
                        onClick={() => void handleRegenerateSingle(v)}
                        aria-label={`Regenerate variation ${idx + 1}`}
                        className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-500 transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRegen ? 'animate-spin' : ''}`} />
                        <span>Regenerate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteVariation(v.id)}
                        aria-label={`Delete variation ${idx + 1}`}
                        className="text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {v.headline && (
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">Suggested headline:</span>{' '}
                      {v.headline}
                    </div>
                  )}

                  <textarea
                    aria-label={`Edit variation ${idx + 1} text`}
                    rows={5}
                    value={v.text}
                    onChange={(e) => handleUpdateVariationText(v.id, e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md text-sm leading-relaxed border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="space-y-0.5 min-w-0">
                      {v.cta && (
                        <div>
                          <span className="font-medium text-slate-700 dark:text-slate-300">CTA:</span> {v.cta}
                        </div>
                      )}
                      {v.hashtags.length > 0 && (
                        <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                          {v.hashtags.join(' ')}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopy(v)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
                      >
                        {copiedId === v.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === v.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!v.isWithinLimit}
                        onClick={() =>
                          void onSaveDraftFromAi({
                            title: v.headline || `${topic.trim().slice(0, 60)} (${v.angle})`,
                            platform: v.platform,
                            content: buildCombinedCopy(v),
                            hashtags: v.hashtags
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] disabled:opacity-50"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>Save Draft</span>
                      </button>

                      <button
                        type="button"
                        disabled={!v.isWithinLimit}
                        onClick={() =>
                          onScheduleFromAi({
                            title: v.headline || `${topic.trim().slice(0, 60)} (${v.angle})`,
                            platform: v.platform,
                            content: buildCombinedCopy(v),
                            hashtags: v.hashtags
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Schedule</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
