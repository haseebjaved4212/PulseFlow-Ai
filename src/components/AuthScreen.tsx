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
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/assets/aistudio/image_92636057.png"
            alt="PulseFlow AI logo"
            className="w-7 h-7 rounded-md object-cover border border-slate-200 dark:border-[#222631]"
          />
          <span className="font-display text-base font-semibold tracking-tight whitespace-nowrap">
            PulseFlow AI
          </span>
        </div>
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

      <main className="flex-1 grid lg:grid-cols-12 max-w-6xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-16 gap-12 items-center">
        <section className="lg:col-span-7 space-y-7">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-indigo-600 dark:text-indigo-400">
              Your Complete Social Media Automation Platform
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.12] max-w-xl">
              PulseFlow AI: Create smarter. Schedule better. Grow consistently.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              PulseFlow AI is an AI-powered social media management and automation platform designed to simplify how creators, businesses, and marketing teams plan, create, schedule, and manage their social media content.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              It combines intelligent content generation with a centralized publishing workspace, allowing users to generate platform-specific content using Gemini AI, organize posts through an interactive publishing calendar, manage scheduled queues, and automate repetitive content workflows—complete with brand voice customization, reusable templates, and operational analytics.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5 pt-5 border-t border-slate-200 dark:border-[#222631]">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>AI Content Studio</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Generate multiple platform-tailored content variations using Gemini AI with brand voice and reusable templates.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Smart Scheduling</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Plan and organize content for LinkedIn, Instagram, Facebook, and X through interactive weekly and monthly calendars.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Publishing Queue &amp; Analytics</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Create, edit, filter, and manage posts from one place while monitoring publishing and automation activity.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Workflow className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Automation Engine &amp; Security</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Automate content repurposing, hashtag suggestions, and queue assistance in a secure Firebase workspace.
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-500 pt-2">
            Built with React, Node.js, Express, Firebase Authentication, Cloud Firestore, and Google Gemini API.
          </p>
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
