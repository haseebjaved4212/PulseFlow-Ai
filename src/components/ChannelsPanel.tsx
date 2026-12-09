import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { fetchPlatformStatuses } from '../services/api';
import type { PlatformAdapterStatus } from '../types/domain';

export default function ChannelsPanel() {
  const [platforms, setPlatforms] = useState<PlatformAdapterStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStatuses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPlatformStatuses();
      setPlatforms(res.platforms);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect server platform adapters.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatuses();
  }, []);

  const liveCount = platforms.filter((p) => p.connected).length;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold">
            Social Publishing Adapters ({liveCount}/{platforms.length || 4} Live Connected)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Live publishing requires platform OAuth credentials configured in server environment variables. Channels without server credentials run transparently in Demo Publishing Mode so scheduling, retries, and queue workflows can be tested end to end without fabricating live external posts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadStatuses()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] self-start sm:self-center shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-56 rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {platforms.map((ch) => (
            <article
              key={ch.id}
              className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#222631]">
                <div>
                  <h3 className="font-display text-sm font-semibold">{ch.label}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{ch.apiStandard}</p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium shrink-0">
                  {ch.connected ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Live Connected</span>
                    </>
                  ) : (
                    <>
                      <Info className="w-4 h-4 text-amber-500" />
                      <span className="text-amber-600 dark:text-amber-400">Not Connected (Demo Mode)</span>
                    </>
                  )}
                </div>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Character Limit</dt>
                  <dd className="font-mono-tabular font-medium mt-0.5">
                    {ch.charLimit.toLocaleString()} characters
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Authentication &amp; OAuth Flow</dt>
                  <dd className="text-slate-700 dark:text-slate-300 mt-0.5">{ch.oauthFlow}</dd>
                </div>

                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Platform Approval Requirements</dt>
                  <dd className="text-slate-700 dark:text-slate-300 mt-0.5">
                    {ch.approvalRequirements}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500 dark:text-slate-400">
                    Server Environment Variables ({ch.missingEnvVars.length === 0 ? 'Configured' : 'Missing'})
                  </dt>
                  <dd className="font-mono text-[11px] text-slate-600 dark:text-slate-300 mt-1 space-y-0.5">
                    {ch.requiredEnvVars.map((envName) => {
                      const isMissing = ch.missingEnvVars.includes(envName);
                      return (
                        <div key={envName} className="flex items-center justify-between">
                          <span>{envName}</span>
                          <span className={isMissing ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-500'}>
                            {isMissing ? 'Unset' : 'Set'}
                          </span>
                        </div>
                      );
                    })}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
