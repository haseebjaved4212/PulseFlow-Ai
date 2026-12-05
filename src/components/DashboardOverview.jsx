import React from 'react';
import { PLATFORMS } from '../data/seedData';
import { formatReadableDateTime } from '../utils/dateUtils';
import { SparklesIcon, CalendarIcon, BoltIcon } from './Icons';

export default function DashboardOverview({
  posts,
  rules,
  onNavigate,
  onEditPost
}) {
  const scheduledPosts = posts
    .filter((p) => p.status === 'scheduled')
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const draftCount = posts.filter((p) => p.status === 'draft').length;
  const aiCount = posts.filter((p) => p.aiGenerated).length;
  const activeRulesCount = rules.filter((r) => r.enabled).length;

  const platformBreakdown = Object.values(PLATFORMS).map((platform) => {
    const count = posts.filter((p) => p.platform === platform.id).length;
    const pct = posts.length ? Math.round((count / posts.length) * 100) : 0;
    return { ...platform, count, pct };
  });

  return (
    <div>
      <section className="kpi-grid" aria-label="Key Metrics">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Scheduled Queue</span>
            <CalendarIcon size={16} />
          </div>
          <div className="kpi-value">{scheduledPosts.length}</div>
          <div className="kpi-meta">{draftCount} drafts waiting review</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Published Posts</span>
            <span className="badge badge-published">Live</span>
          </div>
          <div className="kpi-value">{publishedCount}</div>
          <div className="kpi-meta">Across {Object.keys(PLATFORMS).length} channels</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>AI-Assisted Copy</span>
            <SparklesIcon size={16} />
          </div>
          <div className="kpi-value">
            {posts.length ? `${Math.round((aiCount / posts.length) * 100)}%` : '0%'}
          </div>
          <div className="kpi-meta">{aiCount} of {posts.length} posts AI-generated</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Active Automations</span>
            <BoltIcon size={16} />
          </div>
          <div className="kpi-value">
            {activeRulesCount}/{rules.length}
          </div>
          <div className="kpi-meta">
            {rules.reduce((sum, r) => sum + r.runs, 0)} total automated runs
          </div>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Upcoming Scheduled Posts</h2>
              <p className="card-subtitle">Next posts queued for automatic publishing</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('calendar')}
            >
              Open Calendar
            </button>
          </div>

          {scheduledPosts.length === 0 ? (
            <div className="empty-state">
              No scheduled posts yet. Generate copy with AI or create a new post.
            </div>
          ) : (
            <div className="variant-list">
              {scheduledPosts.slice(0, 4).map((post) => {
                const platform = PLATFORMS[post.platform] || PLATFORMS.linkedin;
                return (
                  <div
                    key={post.id}
                    className="variant-card"
                    style={{ padding: '14px', cursor: 'pointer' }}
                    onClick={() => onEditPost(post)}
                  >
                    <div className="variant-header" style={{ marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="platform-pill">
                          <span
                            className="platform-dot"
                            style={{ background: platform.color }}
                          />
                          {platform.label}
                        </span>
                        <strong style={{ fontSize: '0.9rem' }}>{post.title}</strong>
                      </div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatReadableDateTime(post.scheduledAt)}
                      </span>
                    </div>
                    <p className="queue-excerpt">{post.content}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Channel Distribution</h2>
                <p className="card-subtitle">Posts across connected social networks</p>
              </div>
            </div>
            <div className="bar-list">
              {platformBreakdown.map((item) => (
                <div key={item.id} className="bar-row">
                  <div className="bar-label-row">
                    <span>{item.label}</span>
                    <span>
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${item.pct}%`, background: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Quick Launch</h2>
                <p className="card-subtitle">Jump straight into core workflows</p>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('ai-generator')}
              >
                <SparklesIcon size={16} />
                <span>Generate AI Social Copy</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('queue')}
              >
                Manage Scheduled Queue
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('automation')}
              >
                Configure Automation Rules
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
