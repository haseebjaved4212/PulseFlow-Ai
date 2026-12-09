<div align="center">
  <img src="./public/assets/image.png" alt="PulseFlow AI - Automate. Create. Grow." width="100%">
</div>

# PulseFlow AI - Social Media Automation Platform

PulseFlow AI is a full-stack AI-powered social media management and automation platform built with React, TypeScript, Express, Tailwind CSS, Firebase Authentication, Cloud Firestore, and the Google Gemini API (`@google/genai`).

It implements the complete operational workflow from AI copy generation to multi-channel scheduling, visual calendar orchestration, queue management, durable background job scheduling, configurable workflow automations, brand voice management, and derived operational analytics.

## Core Capabilities

1. **AI Copy Generation Studio (`src/components/AiCopyGenerator.tsx`, `server/services/geminiService.ts`)**
   - Server-side Google Gemini integration (`gemini-4-hydrogen`) with strict JSON schema output.
   - Generates 3 distinct, editable social media copy variations tailored to LinkedIn (3,000 chars), Instagram (2,200 chars), Facebook (63,206 chars), and X (280 chars).
   - Automatically injects persisted Brand Settings (tone, writing guidelines, keywords, restricted phrases, default hashtags) into every prompt.
   - Supports loading reusable templates, regenerating individual or all variations, inline editing with live character counters, copying, saving as draft, or opening directly in the scheduler.

2. **Visual Weekly & Monthly Publishing Calendar (`src/components/PublishingCalendar.tsx`)**
   - Switchable 42-day monthly grid and 7-day weekly column view synchronized to the user's selected IANA timezone.
   - Drag-and-drop rescheduling with past-date protection and locked-state enforcement for already-published posts.
   - Click any current/future day to create a post prefilled for that date, or click any card to inspect/edit.
   - Flags same-platform scheduling conflicts within a 60-minute window.

3. **Scheduled Posts Queue Manager (`src/components/QueueManager.tsx`)**
   - Filterable tabs (`All Posts`, `Upcoming`, `Pending Review`, `Drafts`, `Published`, `Failed / Cancelled`), full-text search across title/body/hashtags, platform & status filters, and date sorting.
   - Full lifecycle actions: inspect detail drawer, edit, duplicate as draft, cancel schedule (with confirmation), retry failed posts, publish immediately, trigger server due-job sync, delete (with confirmation), and formula-safe CSV export.

4. **Automation Engine & Durable Scheduler (`src/components/AutomationPanel.tsx`, `server/jobs/schedulerStore.ts`)**
   - 4 configurable automation rules: **Content Repurposing** (Gemini), **AI Hashtag Suggestions** (Gemini), **Content Queue Assistant**, and **Best-Time Scheduling Assistant** (explicitly labeled as estimated when external engagement analytics are absent).
   - Human-in-the-loop review panels before applying AI drafts or hashtags, idempotency guards preventing duplicate triggers, and persisted execution logs.
   - Persistent server-side job store (`.data/scheduled-jobs.json`) with idempotency keys, exponential backoff retries (`30s`, `60s`, `120s`, capped at `300s`), crash recovery for interrupted `processing` jobs, local dev worker loop, and a Cloud Scheduler webhook (`POST /api/scheduler/tick`).

5. **Brand Voice, Templates, Social Channels & Honest Analytics**
   - Persisted Brand Voice settings and CRUD content templates (`src/components/BrandSettingsPanel.tsx`).
   - Official REST adapters for LinkedIn, Instagram, Facebook, and X (`server/integrations/platformAdapters.ts`) that run in **Live Mode** when server OAuth environment variables are configured, or clearly labeled **Demo Publishing Mode** when credentials are unset.
   - Operational analytics derived strictly from persisted Firestore records (`src/components/AnalyticsPanel.tsx`)—never fabricating external impressions, likes, or follower metrics.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite 8, Tailwind CSS v4 (dark studio default with persisted light toggle), Lucide icons.
- **Backend**: Node.js, Express, `tsx`, Zod request validation, sliding-window rate limiting, Firebase Admin ID-token verification.
- **Database & Auth**: Firebase Authentication (Google Sign-In) + Cloud Firestore with strict Eight-Pillars `firestore.rules`.
- **AI**: Official `@google/genai` SDK (`gemini-4-hydrogen`) executed exclusively server-side.
- **Testing**: Node built-in test runner (`node:test`) via `tsx --test`.

## Prerequisites

- **Node.js** `v20+` (includes `npm`)
- A **Firebase** project with **Google Sign-In** enabled in Firebase Authentication and **Cloud Firestore** configured (`firebase-applet-config.json` is already provisioned in the project root)
- A **Google Gemini API key** (`GEMINI_API_KEY`) for AI copy generation, repurposing, and hashtag suggestions

## Environment Variables

Copy `.env.example` to `.env` in the project root (or configure them in your hosting environment / Secrets manager). **Never prefix secrets with `VITE_`** — all keys are read exclusively by the Node.js Express server.

```bash
cp .env.example .env
```

| Variable | Required? | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Required for AI features | — | Server-side Google Gemini API key powering AI Copy Studio, Content Repurposing, and AI Hashtag Suggestions. |
| `PORT` | Optional | `3000` | Port for the unified Express API + frontend server. |
| `SCHEDULER_SECRET` | Optional (Recommended in prod) | — | Shared secret sent in the `X-Scheduler-Secret` header by Cloud Scheduler/cron when calling `POST /api/scheduler/tick`. |
| `LINKEDIN_ACCESS_TOKEN` | Optional | Demo Mode | OAuth 2.0 access token with `w_member_social` / `w_organization_social` for live LinkedIn publishing. |
| `LINKEDIN_AUTHOR_URN` | Optional | Demo Mode | LinkedIn author URN (e.g., `urn:li:person:...` or `urn:li:organization:...`). |
| `META_ACCESS_TOKEN` | Optional | Demo Mode | Long-lived Meta Graph API access token for live Facebook/Instagram publishing. |
| `META_FACEBOOK_PAGE_ID` | Optional | Demo Mode | Target Facebook Page ID for `/{page-id}/feed`. |
| `META_INSTAGRAM_ACCOUNT_ID` | Optional | Demo Mode | Instagram Professional Account ID linked to your Facebook Page. |
| `X_ACCESS_TOKEN` | Optional | Demo Mode | X API v2 OAuth 2.0 user access token (`tweet.write`) for live posting to X. |

> **Note on Demo Publishing Mode**: You can run and test the entire app without social platform OAuth tokens. Any channel whose credentials are left blank automatically operates in explicitly labeled **Demo Publishing Mode** so scheduling, queue execution, retries, and analytics work end to end without posting to live external accounts.

## Running the Project

### 1. Install dependencies
```bash
npm install
```

### 2. Start in Development Mode
Runs the Express REST API, Vite frontend middleware, and the 30-second local scheduler worker together on `http://localhost:3000`:
```bash
npm run dev
```

Open `http://localhost:3000` in your browser and sign in with Google. On your first sign-in, the app automatically initializes starter posts, automation rules, brand voice settings, and reusable templates in your isolated Firestore workspace.

### 3. Build & Run in Production Mode
```bash
npm run build
NODE_ENV=production npm start
```
In production, Express serves the compiled frontend from `dist/` alongside `/api/*` on `PORT` (default `3000`). To trigger scheduled posts automatically in serverless/Cloud Run environments, schedule a cron job calling `POST /api/scheduler/tick` every minute with header `X-Scheduler-Secret: <SCHEDULER_SECRET>`.

### 4. Verify TypeScript, Firestore Rules & Tests
```bash
npm run lint        # TypeScript type-check (tsc --noEmit)
npm run lint:rules  # Validate firestore.rules via Firebase ESLint plugin
npm test            # Run all unit and Express API integration tests
npm run build       # Verify production Vite bundle
```

## Documentation Index

Complete technical documentation is organized under [`docs/`](./docs/README.md):

- [Architecture](./docs/ARCHITECTURE.md)
- [Database Schema & Firestore Rules](./docs/DATABASE_SCHEMA.md)
- [REST API Reference](./docs/API_REFERENCE.md)
- [Gemini AI Integration](./docs/AI_INTEGRATION.md)
- [Scheduler & Automation Engine](./docs/SCHEDULER_AND_AUTOMATION.md)
- [Social Platform Integrations](./docs/SOCIAL_PLATFORM_INTEGRATIONS.md)
- [Security Architecture](./docs/SECURITY.md)
- [Testing & Verification](./docs/TESTING.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [User Guide](./docs/USER_GUIDE.md)
- [Project Report](./docs/PROJECT_REPORT.md)
