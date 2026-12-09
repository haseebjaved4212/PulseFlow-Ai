import React, { useEffect, useState } from 'react';
import { Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import {
  LANGUAGES,
  PLATFORM_LIST,
  PLATFORMS,
  WRITING_TONES,
  type BrandSettingsRecord,
  type ContentTemplateRecord,
  type PlatformId,
  type WritingTone
} from '../types/domain';

interface BrandSettingsPanelProps {
  brandSettings: BrandSettingsRecord | null;
  templates: ContentTemplateRecord[];
  onSaveBrandSettings: (
    settings: Omit<BrandSettingsRecord, 'userId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onSaveTemplate: (input: {
    id?: string;
    name: string;
    category: string;
    platform: PlatformId;
    tone: WritingTone;
    topicTemplate: string;
    descriptionTemplate: string;
    ctaPreference: string;
  }) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onOpenInAiStudio: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function BrandSettingsPanel({
  brandSettings,
  templates,
  onSaveBrandSettings,
  onSaveTemplate,
  onDeleteTemplate,
  onOpenInAiStudio,
  onNotify
}: BrandSettingsPanelProps) {
  const [brandName, setBrandName] = useState('');
  const [brandDescription, setBrandDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [preferredTone, setPreferredTone] = useState<WritingTone>('Professional');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [writingGuidelines, setWritingGuidelines] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [restrictedText, setRestrictedText] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [savingBrand, setSavingBrand] = useState(false);

  // Template composer
  const [tplId, setTplId] = useState<string | undefined>(undefined);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('Product Launch');
  const [tplPlatform, setTplPlatform] = useState<PlatformId>('linkedin');
  const [tplTone, setTplTone] = useState<WritingTone>('Professional');
  const [tplTopic, setTplTopic] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplCta, setTplCta] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  useEffect(() => {
    if (!brandSettings) return;
    setBrandName(brandSettings.brandName || '');
    setBrandDescription(brandSettings.brandDescription || '');
    setTargetAudience(brandSettings.targetAudience || '');
    setPreferredTone(brandSettings.preferredTone || 'Professional');
    setPreferredLanguage(brandSettings.preferredLanguage || 'English');
    setWritingGuidelines(brandSettings.writingGuidelines || '');
    setKeywordsText((brandSettings.brandKeywords || []).join(', '));
    setRestrictedText((brandSettings.restrictedPhrases || []).join(', '));
    setHashtagsText((brandSettings.defaultHashtags || []).join(' '));
  }, [brandSettings]);

  const splitList = (raw: string, delimiter: RegExp): string[] =>
    Array.from(
      new Set(
        raw
          .split(delimiter)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await onSaveBrandSettings({
        brandName: brandName.trim(),
        brandDescription: brandDescription.trim(),
        targetAudience: targetAudience.trim(),
        preferredTone,
        writingGuidelines: writingGuidelines.trim(),
        preferredLanguage,
        brandKeywords: splitList(keywordsText, /,/g).slice(0, 25),
        restrictedPhrases: splitList(restrictedText, /,/g).slice(0, 25),
        defaultHashtags: splitList(hashtagsText, /[\s,]+/g)
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
          .slice(0, 20)
      });
      onNotify('Brand voice settings saved and active for Gemini prompts.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save brand settings.', 'error');
    } finally {
      setSavingBrand(false);
    }
  };

  const handleEditTemplate = (tpl: ContentTemplateRecord) => {
    setTplId(tpl.id);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplPlatform(tpl.platform);
    setTplTone(tpl.tone);
    setTplTopic(tpl.topicTemplate);
    setTplDesc(tpl.descriptionTemplate);
    setTplCta(tpl.ctaPreference);
  };

  const resetTemplateForm = () => {
    setTplId(undefined);
    setTplName('');
    setTplCategory('Product Launch');
    setTplPlatform('linkedin');
    setTplTone('Professional');
    setTplTopic('');
    setTplDesc('');
    setTplCta('');
  };

  const handleSaveTemplateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplTopic.trim()) {
      onNotify('Template name and topic prompt are required.', 'error');
      return;
    }
    setSavingTpl(true);
    try {
      await onSaveTemplate({
        id: tplId,
        name: tplName.trim(),
        category: tplCategory.trim() || 'General',
        platform: tplPlatform,
        tone: tplTone,
        topicTemplate: tplTopic.trim(),
        descriptionTemplate: tplDesc.trim(),
        ctaPreference: tplCta.trim()
      });
      onNotify(tplId ? 'Template updated.' : 'Reusable content template created.', 'success');
      resetTemplateForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save template.', 'error');
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Brand Voice Profile */}
      <section className="lg:col-span-6 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold">Brand Voice &amp; AI Guardrails</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Persisted to your account and automatically injected into server-side Gemini copy and repurposing prompts.
          </p>
        </div>

        <form onSubmit={(e) => void handleSaveBrand(e)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="brand-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Brand / Workspace Name
              </label>
              <input
                id="brand-name"
                type="text"
                maxLength={120}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              />
            </div>

            <div>
              <label htmlFor="brand-audience" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Default Target Audience
              </label>
              <input
                id="brand-audience"
                type="text"
                maxLength={300}
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="brand-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Brand Positioning Description
            </label>
            <textarea
              id="brand-desc"
              rows={2}
              maxLength={1000}
              value={brandDescription}
              onChange={(e) => setBrandDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="brand-tone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Tone
              </label>
              <select
                id="brand-tone"
                value={preferredTone}
                onChange={(e) => setPreferredTone(e.target.value as WritingTone)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              >
                {WRITING_TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="brand-lang" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Language
              </label>
              <select
                id="brand-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="brand-guidelines" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Writing Guidelines
            </label>
            <textarea
              id="brand-guidelines"
              rows={3}
              maxLength={1500}
              value={writingGuidelines}
              onChange={(e) => setWritingGuidelines(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
            />
          </div>

          <div>
            <label htmlFor="brand-keywords" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Core Brand Keywords (comma separated)
            </label>
            <input
              id="brand-keywords"
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
            />
          </div>

          <div>
            <label htmlFor="brand-restricted" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Restricted Phrases to Avoid (comma separated)
            </label>
            <input
              id="brand-restricted"
              type="text"
              value={restrictedText}
              onChange={(e) => setRestrictedText(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
            />
          </div>

          <div>
            <label htmlFor="brand-hashtags" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Default Brand Hashtags
            </label>
            <input
              id="brand-hashtags"
              type="text"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm font-mono border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
            />
          </div>

          <button
            type="submit"
            disabled={savingBrand}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white"
          >
            <Save className="w-4 h-4" />
            <span>{savingBrand ? 'Saving Brand Voice...' : 'Save Brand Settings'}</span>
          </button>
        </form>
      </section>

      {/* Reusable Content Templates */}
      <div className="lg:col-span-6 space-y-6">
        <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold">
                {tplId ? 'Edit Content Template' : 'New Reusable Template'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Load saved briefs directly inside the AI Copy Studio.
              </p>
            </div>
            {tplId && (
              <button
                type="button"
                onClick={resetTemplateForm}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleSaveTemplateSubmit(e)} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Template Name
                </label>
                <input
                  id="tpl-name"
                  type="text"
                  required
                  maxLength={120}
                  placeholder="e.g., Weekly Changelog Highlight"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
                />
              </div>
              <div>
                <label htmlFor="tpl-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <input
                  id="tpl-category"
                  type="text"
                  maxLength={60}
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tpl-platform" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Platform
                </label>
                <select
                  id="tpl-platform"
                  value={tplPlatform}
                  onChange={(e) => setTplPlatform(e.target.value as PlatformId)}
                  className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
                >
                  {PLATFORM_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tpl-tone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Default Tone
                </label>
                <select
                  id="tpl-tone"
                  value={tplTone}
                  onChange={(e) => setTplTone(e.target.value as WritingTone)}
                  className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
                >
                  {WRITING_TONES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="tpl-topic" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Topic Prompt Template
              </label>
              <input
                id="tpl-topic"
                type="text"
                required
                maxLength={500}
                placeholder="Announcing [Feature] for [Audience]"
                value={tplTopic}
                onChange={(e) => setTplTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              />
            </div>

            <div>
              <label htmlFor="tpl-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Brief Notes &amp; Structure
              </label>
              <textarea
                id="tpl-desc"
                rows={2}
                maxLength={1000}
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              />
            </div>

            <div>
              <label htmlFor="tpl-cta" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                CTA Preference
              </label>
              <input
                id="tpl-cta"
                type="text"
                maxLength={200}
                value={tplCta}
                onChange={(e) => setTplCta(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B]"
              />
            </div>

            <button
              type="submit"
              disabled={savingTpl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingTpl ? 'Saving...' : tplId ? 'Update Template' : 'Save Template'}</span>
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222631] flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">Saved Templates ({templates.length})</h3>
            <button
              type="button"
              onClick={onOpenInAiStudio}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open AI Studio</span>
            </button>
          </div>

          {templates.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No templates saved yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#222631]">
              {templates.map((tpl) => (
                <div key={tpl.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold">{tpl.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {PLATFORMS[tpl.platform].label} · {tpl.tone} · {tpl.category}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {tpl.topicTemplate}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditTemplate(tpl)}
                      className="px-2.5 py-1 rounded-md text-xs border border-slate-200 dark:border-[#222631] hover:bg-slate-100 dark:hover:bg-[#171A21]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteTemplate(tpl.id)}
                      aria-label={`Delete template ${tpl.name}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
