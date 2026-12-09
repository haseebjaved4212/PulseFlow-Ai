import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Layers,
  Moon,
  Sparkles,
  Sun,
  Workflow
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthScreen() {
  const { signInWithGoogle, authError, clearAuthError, theme, toggleTheme } = useAuth();
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    clearAuthError();
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]">
      <header className="h-16 px-6 lg:px-10 border-b border-slate-200 dark:border-[#222631] flex items-center justify-between">
        <span className="font-display text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
          PulseFlow AI
        </span>
        <button
          type="button"
          onClick={() => void toggleTheme()}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </header>

      <main className="flex-1 grid lg:grid-cols-12 max-w-6xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-20 gap-12 items-center">
        <section className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-indigo-600 dark:text-indigo-400">
              Social Media Operations &amp; Automation
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.12] max-w-xl">
              Plan, generate, and schedule social content from one reliable workspace.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              PulseFlow AI combines server-side Gemini copy generation, an interactive weekly and monthly publishing calendar, an idempotent scheduling queue, and configurable workflow automations backed by user-isolated Cloud Firestore storage.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-[#222631]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Gemini Copy Studio</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Generate three distinct, character-checked post variations aligned with your saved brand voice.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Visual Publishing Calendar</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Switch between weekly and monthly timelines with drag-and-drop rescheduling and conflict checks.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Persistent Post Queue</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Filter across seven lifecycle states, export CSV reports, and track server-side scheduled jobs.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Workflow className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Transparent Automation</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Repurpose posts, enrich hashtags, and audit execution logs with honest platform adapter states.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-7 sm:p-8 space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Sign in to your workspace
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Authenticate with Google to access your isolated posts, brand settings, publishing calendar, and automation logs.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={signingIn}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.72 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.78 4.1 14.68 3.1 12.17 3.1 7.1 3.1 3 7.21 3 12.5s4.1 9.4 9.17 9.4c5.29 0 8.8-3.72 8.8-8.97 0-.6-.06-1.06-.15-1.83z"
                />
              </svg>
              <span>{signingIn ? 'Signing in with Google...' : 'Continue with Google'}</span>
            </button>

            <div className="pt-4 border-t border-slate-200 dark:border-[#222631] space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <p>
                First-time accounts are automatically populated once with starter posts, automation rules, and brand templates so you can test every workflow immediately.
              </p>
              <p>
                All records are isolated to your Firebase user ID and enforced by Firestore security rules.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
