import React, { useState } from "react";
import { PLATFORMS, TONES } from "../data/seedData";
import { generateSocialCopy, getAiModeInfo } from "../services/aiService";
import { SparklesIcon } from "./Icons";

export default function AiCopyGenerator({
  onScheduleFromAi,
  onSaveDraftFromAi,
  onNotify,
}) {
  const [platform, setPlatform] = useState("linkedin");
  const [tone, setTone] = useState("Professional");
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [includeHashtags, setIncludeHashtags] = useState(true);
  const [includeCta, setIncludeCta] = useState(true);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const aiInfo = getAiModeInfo();
  const activePlatform = PLATFORMS[platform];

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError("Please enter a topic or campaign brief to generate copy.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const results = await generateSocialCopy({
        topic,
        platform,
        tone,
        audience,
        includeHashtags,
        includeCta,
      });
      setVariants(results);
      onNotify(
        `Generated ${results.length} ${activePlatform.label} copy variants.`,
      );
    } catch (err) {
      setError(err.message || "Unable to generate copy. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify("Copied text to clipboard.");
    } catch {
      onNotify("Copy failed — please select and copy manually.");
    }
  };

  return (
    <div className="two-col-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">AI Content Brief</h2>
            <p className="card-subtitle">
              {aiInfo.mode === "live"
                ? `Connected to ${aiInfo.model}`
                : "Local demo generator"}
            </p>
          </div>
          <div className="ai-engine-state">
            <span className={`ai-mode-indicator ${aiInfo.mode}`}>
              {aiInfo.mode === "live" ? "Live API" : "Demo mode"}
            </span>
            <span>{activePlatform.label}</span>
          </div>
        </div>

        <form onSubmit={handleGenerate}>
          <div className="form-group">
            <label className="form-label">Target Platform</label>
            <div className="chip-group">
              {Object.values(PLATFORMS).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`chip ${platform === item.id ? "selected" : ""}`}
                  onClick={() => setPlatform(item.id)}
                >
                  <span
                    className="platform-dot"
                    style={{ background: item.color }}
                  />
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="ai-topic">
              Topic, Product, or Key Message
            </label>
            <textarea
              id="ai-topic"
              className="form-textarea"
              placeholder="e.g., Launching our new automated weekly content calendar that saves marketing teams 6 hours per week"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="ai-tone">
                Brand Tone
              </label>
              <select
                id="ai-tone"
                className="form-select"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ai-audience">
                Target Audience (Optional)
              </label>
              <input
                id="ai-audience"
                type="text"
                className="form-input"
                placeholder="e.g., SaaS founders, social managers"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
              />
            </div>
          </div>

          <div className="checkbox-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={includeHashtags}
                onChange={(e) => setIncludeHashtags(e.target.checked)}
              />
              Include curated hashtags
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={includeCta}
                onChange={(e) => setIncludeCta(e.target.checked)}
              />
              Add call-to-action (CTA)
            </label>
          </div>

          {error && (
            <p
              style={{
                color: "var(--danger)",
                fontSize: "0.84rem",
                marginBottom: "12px",
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={loading}
          >
            <SparklesIcon size={16} />
            <span>
              {loading
                ? "Generating AI Variants..."
                : "Generate 3 Copy Variants"}
            </span>
          </button>
        </form>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Generated Output</h2>
            <p className="card-subtitle">
              Platform limit: {activePlatform.charLimit.toLocaleString()}{" "}
              characters
            </p>
          </div>
          {variants.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleGenerate}
              disabled={loading}
            >
              Regenerate
            </button>
          )}
        </div>

        {variants.length === 0 ? (
          <div className="empty-state">
            Enter your topic on the left and click{" "}
            <strong>Generate 3 Copy Variants</strong> to produce
            ready-to-schedule social posts.
          </div>
        ) : (
          <div className="variant-list">
            {variants.map((variant) => {
              const charCount = variant.text.length;
              const isOver = charCount > activePlatform.charLimit;

              return (
                <article key={variant.id} className="variant-card">
                  <div className="variant-header">
                    <strong style={{ fontSize: "0.88rem" }}>
                      {variant.label}
                    </strong>
                    <span className={`char-counter ${isOver ? "over" : ""}`}>
                      {charCount} / {activePlatform.charLimit} chars
                    </span>
                  </div>

                  <div className="variant-body">{variant.text}</div>

                  <div className="variant-footer">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleCopy(variant.text)}
                    >
                      Copy Text
                    </button>

                    <div className="action-group">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          onSaveDraftFromAi({
                            title: `${topic.slice(0, 36)} (${variant.label})`,
                            platform,
                            content: variant.text,
                          })
                        }
                      >
                        Save Draft
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          onScheduleFromAi({
                            title: `${topic.slice(0, 36)} (${variant.label})`,
                            platform,
                            content: variant.text,
                          })
                        }
                      >
                        Schedule Post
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
