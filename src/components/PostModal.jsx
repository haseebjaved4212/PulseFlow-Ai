import React, { useEffect, useState } from 'react';
import { PLATFORMS } from '../data/seedData';
import { CloseIcon } from './Icons';

export default function PostModal({ isOpen, initialPost, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState('linkedin');
  const [status, setStatus] = useState('scheduled');
  const [scheduledAt, setScheduledAt] = useState('');
  const [content, setContent] = useState('');
  const [aiGenerated, setAiGenerated] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialPost) {
      setTitle(initialPost.title || '');
      setPlatform(initialPost.platform || 'linkedin');
      setStatus(initialPost.status || 'scheduled');
      setScheduledAt(
        initialPost.scheduledAt || new Date().toISOString().slice(0, 16)
      );
      setContent(initialPost.content || '');
      setAiGenerated(Boolean(initialPost.aiGenerated));
    }
  }, [isOpen, initialPost]);

  if (!isOpen) return null;

  const activePlatform = PLATFORMS[platform] || PLATFORMS.linkedin;
  const charCount = content.length;
  const isOverLimit = charCount > activePlatform.charLimit;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onSave({
      id: initialPost?.id || `post-${Date.now()}`,
      title: title.trim(),
      platform,
      status,
      scheduledAt,
      content: content.trim(),
      aiGenerated
    });
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Post Editor">
      <div className="modal-box">
        <div className="modal-header">
          <h2 className="card-title">
            {initialPost?.id ? 'Edit Scheduled Post' : 'Create & Schedule Post'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="post-title">
              Campaign / Post Title
            </label>
            <input
              id="post-title"
              type="text"
              className="form-input"
              required
              placeholder="e.g., Q4 Product Update"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="post-platform">
                Platform
              </label>
              <select
                id="post-platform"
                className="form-select"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
              >
                {Object.values(PLATFORMS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="post-status">
                Status
              </label>
              <select
                id="post-status"
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="scheduled">Scheduled</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="post-schedule">
              Publish Date & Time
            </label>
            <input
              id="post-schedule"
              type="datetime-local"
              className="form-input"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>

          <div className="form-group">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '6px'
              }}
            >
              <label className="form-label" htmlFor="post-content" style={{ marginBottom: 0 }}>
                Post Copy
              </label>
              <span className={`char-counter ${isOverLimit ? 'over' : ''}`}>
                {charCount} / {activePlatform.charLimit}
              </span>
            </div>
            <textarea
              id="post-content"
              className="form-textarea"
              rows={5}
              required
              placeholder="Write or paste your social media post..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>

          <div className="modal-footer">
            {initialPost?.id && (
              <button
                type="button"
                className="btn btn-danger"
                style={{ marginRight: 'auto' }}
                onClick={() => onDelete(initialPost.id)}
              >
                Delete
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isOverLimit}>
              {initialPost?.id ? 'Save Changes' : 'Add to Queue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
