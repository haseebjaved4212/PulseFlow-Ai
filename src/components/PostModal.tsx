import React, { useEffect, useState } from 'react';
import { AlertCircle, Copy, Send, Trash2, X } from 'lucide-react';
import {
  PLATFORM_LIST,
  PLATFORMS,
  type PlatformId,
  type PostRecord,
  type PostStatus
} from '../types/domain';
import {
  fromDatetimeLocalToIso,
  toDatetimeLocalValue
} from '../utils/dateUtils';
import { validatePostInput } from '../utils/postValidation';

export interface PostDraftInput {
  id?: string;
  title: string;
  content: string;
  platform: PlatformId;
  status: PostStatus;
  scheduledAt: string;
  hashtags: string[];
  mediaUrls: string[];
  aiGenerated: boolean;
  publishMode?: 'none' | 'demo' | 'live';
  externalPostId?: string;
  errorMessage?: string;
  publishedAt?: string;
}

interface PostModalProps {
  open: boolean;
  initialPost: PostDraftInput | null;
  timezone: string;
  onClose: () => void;
  onSave: (draft: PostDraftInput) => Promise<void>;
  onDelete?: (postId: string) => void;
  onDuplicate?: (post: PostDraftInput) => Promise<void>;
  onPublishNow?: (post: PostRecord) => Promise<void>;
  existingRecord?: PostRecord | null;
}

export default function PostModal({
  open,
  initialPost,
  timezone,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
  onPublishNow,
  existingRecord
}: PostModalProps) {
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<PlatformId>('linkedin');
  const [status, setStatus] = useState<PostStatus>('scheduled');
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [content, setContent] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [mediaUrlText, setMediaUrlText] = useState('');
  const [aiGenerated, setAiGenerated] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !initialPost) return;
    setTitle(initialPost.title || '');
    setPlatform(initialPost.platform || 'linkedin');
    setStatus(initialPost.status || 'scheduled');
    setScheduledLocal(toDatetimeLocalValue(initialPost.scheduledAt || ''));
    setContent(initialPost.content || '');
    setHashtagsText((initialPost.hashtags || []).join(' '));
    setMediaUrlText((initialPost.mediaUrls || []).join('\n'));
    setAiGenerated(Boolean(initialPost.aiGenerated));
    setErrors([]);
  }, [open, initialPost]);

  if (!open || !initialPost) return null;

  const isPublishedLocked = existingRecord?.status === 'published';
  const meta = PLATFORMS[platform];
  const charCount = content.length;
  const isOverLimit = charCount > meta.charLimit;

  const parseHashtags = (raw: string): string[] =>
    Array.from(
      new Set(
        raw
          .split(/[\s,]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
      )
    ).slice(0, 30);

  const parseMediaUrls = (raw: string): string[] =>
    raw
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean)
      .slice(0, 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishedLocked) return;

    const scheduledIso = scheduledLocal ? fromDatetimeLocalToIso(scheduledLocal) : '';
    const mediaUrls = parseMediaUrls(mediaUrlText);
    const validation = validatePostInput({
      title,
      content,
      platform,
      status,
      scheduledAt: scheduledIso,
      mediaUrls
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors([]);
    setSaving(true);
    try {
      await onSave({
        id: initialPost.id,
        title: title.trim(),
        content: content.trim(),
        platform,
        status,
        scheduledAt: scheduledIso,
        hashtags: parseHashtags(hashtagsText),
        mediaUrls,
        aiGenerated
      });
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Unable to save post.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-modal-heading"
    >
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-6 my-8 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#222631]">
          <div>
            <h2 id="post-modal-heading" className="font-display text-lg font-semibold">
              {initialPost.id
                ? isPublishedLocked
                  ? 'Published Post Record'
                  : 'Edit Post'
                : 'Create Post'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Timezone: <span className="font-mono-tabular">{timezone}</span>
              {aiGenerated ? ' · AI-assisted copy' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close post editor"
            className="p-2 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isPublishedLocked && (
          <div className="rounded-md border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300">
            This post is published ({existingRecord.publishMode === 'live' ? 'Live API' : 'Demo Publishing Mode'}) and locked against edits. Use Duplicate to create an editable draft copy.
          </div>
        )}

        {existingRecord?.errorMessage && (
          <div className="rounded-md border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
            Last publishing error: {existingRecord.errorMessage}
          </div>
        )}

        {errors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 space-y-1 text-xs text-red-700 dark:text-red-300"
          >
            {errors.map((err) => (
              <div key={err} className="flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="post-editor-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Post Title
            </label>
            <input
              id="post-editor-title"
              type="text"
              disabled={isPublishedLocked}
              maxLength={160}
              placeholder="e.g., Q2 Product Engineering Update"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] disabled:opacity-60"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="post-editor-platform" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Platform
              </label>
              <select
                id="post-editor-platform"
                disabled={isPublishedLocked}
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformId)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] disabled:opacity-60"
              >
                {PLATFORM_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="post-editor-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Lifecycle Status
              </label>
              <select
                id="post-editor-status"
                disabled={isPublishedLocked}
                value={status}
                onChange={(e) => setStatus(e.target.value as PostStatus)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] disabled:opacity-60"
              >
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="scheduled">Scheduled</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
                {isPublishedLocked && <option value="published">Published</option>}
              </select>
            </div>

            <div>
              <label htmlFor="post-editor-schedule" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Scheduled Date &amp; Time
              </label>
              <input
                id="post-editor-schedule"
                type="datetime-local"
                disabled={isPublishedLocked}
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm font-mono-tabular border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="post-editor-content" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Post Copy
              </label>
              <span
                className={`text-xs font-mono-tabular ${
                  isOverLimit ? 'text-red-500 font-semibold' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {charCount.toLocaleString()} / {meta.charLimit.toLocaleString()} chars
              </span>
            </div>
            <textarea
              id="post-editor-content"
              rows={6}
              disabled={isPublishedLocked}
              placeholder="Write your social media copy..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2.5 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] leading-relaxed disabled:opacity-60"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-editor-hashtags" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Hashtags (space or comma separated)
              </label>
              <input
                id="post-editor-hashtags"
                type="text"
                disabled={isPublishedLocked}
                placeholder="#ContentOps #ProductLaunch"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-sm border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="post-editor-media" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Media URLs (optional, one https:// URL per line)
              </label>
              <textarea
                id="post-editor-media"
                rows={2}
                disabled={isPublishedLocked}
                placeholder="https://cdn.example.com/release-banner.png"
                value={mediaUrlText}
                onChange={(e) => setMediaUrlText(e.target.value)}
                className="w-full px-3 py-2 rounded-md text-xs font-mono border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6] disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-slate-200 dark:border-[#222631]">
            <div className="flex items-center gap-2">
              {initialPost.id && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(initialPost.id!)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
              {initialPost.id && onDuplicate && (
                <button
                  type="button"
                  onClick={() =>
                    void onDuplicate({
                      title,
                      content,
                      platform,
                      status: 'draft',
                      scheduledAt: '',
                      hashtags: parseHashtags(hashtagsText),
                      mediaUrls: parseMediaUrls(mediaUrlText),
                      aiGenerated
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate as Draft</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {existingRecord && !isPublishedLocked && onPublishNow && (
                <button
                  type="button"
                  onClick={() => void onPublishNow(existingRecord)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#171A21] transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publish Now</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md text-sm font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] transition-colors"
              >
                Close
              </button>
              {!isPublishedLocked && (
                <button
                  type="submit"
                  disabled={saving || isOverLimit}
                  className="px-4 py-2 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors"
                >
                  {saving ? 'Saving...' : initialPost.id ? 'Save Changes' : 'Save Post'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
