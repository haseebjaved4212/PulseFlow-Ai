import React from 'react';

export default function AutomationPanel({ rules, onToggleRule, onRunRuleNow }) {
  return (
    <div>
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Automated Content Workflows</h2>
            <p className="card-subtitle">
              Enable or trigger rules that automate repetitive scheduling, repurposing, and
              hashtag enrichment tasks.
            </p>
          </div>
          <span className="badge badge-published">
            {rules.filter((r) => r.enabled).length} Active
          </span>
        </div>
      </div>

      <div className="rules-grid">
        {rules.map((rule) => (
          <article key={rule.id} className="rule-card">
            <div>
              <div className="rule-top">
                <div>
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '4px' }}>
                    {rule.name}
                  </h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {rule.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={`Toggle ${rule.name}`}
                  className={`toggle-switch ${rule.enabled ? 'on' : ''}`}
                  onClick={() => onToggleRule(rule.id)}
                >
                  <span className="toggle-knob" />
                </button>
              </div>

              <div
                style={{
                  marginTop: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)'
                }}
              >
                <div>
                  <strong>Trigger:</strong> {rule.trigger}
                </div>
                <div>
                  <strong>Action:</strong> {rule.action}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '12px',
                borderTop: '1px solid var(--border)'
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {rule.runs} automated runs
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onRunRuleNow(rule.id)}
              >
                Run Now
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
