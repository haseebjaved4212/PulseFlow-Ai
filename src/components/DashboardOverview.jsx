import React from "react";
import { PLATFORMS } from "../data/seedData";
import { formatReadableDateTime } from "../utils/dateUtils";
import { SparklesIcon, CalendarIcon, BoltIcon } from "./Icons";

export default function DashboardOverview({
  posts,
  rules,
  onNavigate,
  onEditPost,
}) {
  const scheduledPosts = posts
    .filter((p) => p.status === "scheduled")
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;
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
            <span>Scheduled</span>
            <CalendarIcon size={16} />
          </div>
          <div className="kpi-value">{scheduledPosts.length}</div>
          <div className="kpi-meta">
            {draftCount} {draftCount === 1 ? "draft" : "drafts"} waiting review
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Published</span>
          </div>
          <div className="kpi-value">{publishedCount}</div>
          <div className="kpi-meta">
            {platformBreakdown.filter((item) => item.count > 0).length} of{" "}
            {Object.keys(PLATFORMS).length} channels in use
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>AI-Assisted Copy</span>
            <SparklesIcon size={16} />
          </div>
          <div className="kpi-value">
            {posts.length
              ? `${Math.round((aiCount / posts.length) * 100)}%`
              : "0%"}
          </div>
          <div className="kpi-meta">
            {aiCount} of {posts.length} posts AI-generated
          </div>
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
              <p className="card-subtitle">
                Next posts queued for automatic publishing
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("calendar")}
            >
              Open Calendar
            </button>
          </div>

          {scheduledPosts.length === 0 ? (
            <div className="empty-state">
              No scheduled posts yet. Generate copy with AI or create a new
              post.
            </div>
          ) : (
            <div className="publishing-record-list">
              {scheduledPosts.slice(0, 5).map((post) => {
                const platform = PLATFORMS[post.platform] || PLATFORMS.linkedin;
                return (
                  <button
                    key={post.id}
                    type="button"
                    className="publishing-record"
                    onClick={() => onEditPost(post)}
                  >
                    <span
                      className="publishing-platform-mark"
                      style={{ background: platform.color }}
                      aria-hidden="true"
                    />
                    <span className="publishing-record-main">
                      <strong>{post.title}</strong>
                      <span className="publishing-record-excerpt">
                        {post.content}
                      </span>
                    </span>
                    <span className="publishing-record-meta">
                      <span>{platform.label}</span>
                      <time>{formatReadableDateTime(post.scheduledAt)}</time>
                    </span>
                    <span className="badge badge-scheduled">Scheduled</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Channel Distribution</h2>
                <p className="card-subtitle">
                  Posts across connected social networks
                </p>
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

          <section className="card automation-summary">
            <div className="card-header">
              <div>
                <h2 className="card-title">Automation Activity</h2>
                <p className="card-subtitle">
                  Current rules and execution volume
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onNavigate("automation")}
              >
                Manage
              </button>
            </div>
            <div className="automation-summary-grid">
              <div>
                <span className="automation-summary-value">
                  {activeRulesCount}
                </span>
                <span className="automation-summary-label">Active rules</span>
              </div>
              <div>
                <span className="automation-summary-value">
                  {rules.reduce((sum, rule) => sum + rule.runs, 0)}
                </span>
                <span className="automation-summary-label">Recorded runs</span>
              </div>
            </div>
            <div className="review-status-row">
              <span>{draftCount} drafts</span>
              <button type="button" onClick={() => onNavigate("queue")}>
                Review queue
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
