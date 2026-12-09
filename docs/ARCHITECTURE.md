# System Architecture

## High-Level Topology

PulseFlow AI is structured as a single-origin full-stack Node.js + React application served on port `3000`:

- **Express Server (`server.ts`)**:
  - Mounts the authenticated REST API under `/api/*` (`server/routes/api.ts`).
  - In development, mounts Vite's middleware (`vite.createServer({ middlewareMode: true })`) so frontend assets and backend endpoints share one origin with zero CORS friction.
  - In production (`NODE_ENV=production`), serves the compiled Vite bundle from `dist/` and falls back to `dist/index.html` for SPA routing.
  - Runs a local development scheduler worker loop every 30 seconds (`schedulerStore.processDueJobs()`), complemented by the external webhook endpoint `POST /api/scheduler/tick` for production Cloud Scheduler triggers.
- **React + TypeScript SPA (`src/`)**:
  - Authenticates users via Firebase Auth (`signInWithPopup` with Google Provider) in `src/context/AuthContext.tsx`.
  - Reads and writes user-owned domain records directly against Cloud Firestore via `src/services/firestoreService.ts`, enforced by deployed server-side `firestore.rules`.
  - Calls Express `/api/*` endpoints via `src/services/api.ts`, attaching a fresh Firebase ID token (`Authorization: Bearer <token>`) on every request.

## Architectural Boundary: Firebase Starter-Tier Compatibility

Server-side Firestore writes via `firebase-admin` require Google Cloud IAM service-account privileges that are unavailable on Firebase Starter Tier environments. However, Firebase ID token verification (`firebase-admin/auth`'s `verifyIdToken`) requires only `projectId` and works reliably across all environments.

PulseFlow AI adopts a clean split-responsibility architecture:
1. **Cloud Firestore (via authenticated Client SDK + `firestore.rules`)** is the primary persistent store for user profiles, posts, scheduled job mirrors, automation rules, automation logs, activity logs, brand settings, and content templates. Every query enforces `where('userId', '==', uid)` and bounded `limit(...)`, and `firestore.rules` validates ownership, schema allowlists, immutability, and server timestamps.
2. **Express Backend (`server/`)** verifies Firebase ID tokens via `firebase-admin/auth`, holds all sensitive secrets (`GEMINI_API_KEY`, `SCHEDULER_SECRET`, optional social OAuth tokens), executes Gemini AI requests, executes social platform REST adapters, and maintains the durable atomic JSON job queue (`.data/scheduled-jobs.json`) for scheduled background execution.

## Directory Structure

```text
/
├── server.ts                          # Express + Vite middleware + dev scheduler loop
├── server/
│   ├── middleware/
│   │   ├── auth.ts                    # Firebase ID token + X-Scheduler-Secret middleware
│   │   └── rateLimit.ts               # Sliding-window per-client rate limiter
│   ├── services/
│   │   └── geminiService.ts           # Official @google/genai structured copy/repurpose/hashtag service
│   ├── integrations/
│   │   └── platformAdapters.ts        # LinkedIn, Instagram, Facebook, X REST adapters + Demo Mode
│   ├── jobs/
│   │   └── schedulerStore.ts          # Atomic durable job store, idempotency, backoff retries, recovery
│   └── routes/
│       └── api.ts                     # Zod-validated REST API routes & centralized error handler
├── src/
│   ├── main.tsx                       # ErrorBoundary + AuthProvider root mount
│   ├── App.tsx                        # Auth gate, Firestore subscriptions, scheduler sync, 8 views
│   ├── index.css                      # Tailwind v4 + @custom-variant dark + studio typography
│   ├── types/domain.ts                # Shared frontend/backend TypeScript domain types & constants
│   ├── lib/firebase.ts                # Firebase SDK init using firebase-applet-config.json
│   ├── context/AuthContext.tsx        # Google Auth, one-time workspace bootstrap, theme & timezone
│   ├── services/
│   │   ├── api.ts                     # Authenticated fetch client for /api/*
│   │   └── firestoreService.ts        # Bounded Firestore subscriptions, mutations & sentinel seeding
│   ├── utils/
│   │   ├── dateUtils.ts               # Timezone date keys, 42-day month & 7-day week grids, conflicts
│   │   └── postValidation.ts          # Post validation, queue filter/sort, safe CSV, real metrics
│   └── components/                    # AuthScreen, Sidebar, Header, DashboardOverview, AiCopyGenerator,
│                                      # PublishingCalendar, QueueManager, AutomationPanel,
│                                      # BrandSettingsPanel, ChannelsPanel, AnalyticsPanel,
│                                      # PostModal, ConfirmDialog, Toast, ErrorBoundary
├── tests/
│   ├── unit/                          # Validation, calendar/date, scheduler & Gemini helper unit tests
│   └── integration/                   # Live ephemeral Express REST API & security middleware tests
├── firestore.rules                    # Hardened Eight-Pillars Firestore security rules (ESLint-verified)
└── firebase-blueprint.json            # Machine-readable Firestore schema & collection blueprint
```

## UI & Design System

- **Default Theme**: Dark studio workspace (`#09090B` canvas, `#111318` elevated surfaces, `#222631` hairline borders, `#F4F4F6` primary text) with a persistent Light Mode toggle synced to `users/{uid}.theme` and `localStorage`.
- **Typography**: `Plus Jakarta Sans` (display headings), `DM Sans` (body UI), `JetBrains Mono` with `tabular-nums` (KPI counts, character counters, timestamps, calendar cells).
- **Accessibility**: Semantic landmarks (`<aside>`, `<header>`, `<main>`, `<section>`), keyboard-accessible dialogs (`role="dialog"`, `aria-modal="true"`), switch/tab roles, explicit `<label>` bindings, and `prefers-reduced-motion` support.
