# PulseFlow AI Documentation

This directory contains the complete engineering documentation for **PulseFlow AI**, matching the implemented codebase and verified runtime architecture.

## Documents

| Document | Scope |
| --- | --- |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | System boundaries, frontend/backend topology, Firebase Auth/Firestore integration, and design decisions. |
| [`DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) | All 8 Cloud Firestore collections, document fields, cardinality, and Eight-Pillars `firestore.rules`. |
| [`API_REFERENCE.md`](./API_REFERENCE.md) | Every Express REST endpoint, authentication requirements, Zod request schemas, and error formats. |
| [`AI_INTEGRATION.md`](./AI_INTEGRATION.md) | Server-side `@google/genai` integration, prompt construction, brand voice injection, schema enforcement, and timeout handling. |
| [`SCHEDULER_AND_AUTOMATION.md`](./SCHEDULER_AND_AUTOMATION.md) | Durable job store, idempotency keys, exponential backoff retries, crash recovery, and the 4 automation rules. |
| [`SOCIAL_PLATFORM_INTEGRATIONS.md`](./SOCIAL_PLATFORM_INTEGRATIONS.md) | Official REST publishing adapters for LinkedIn, Instagram, Facebook, and X, plus Demo Publishing Mode transparency. |
| [`SECURITY.md`](./SECURITY.md) | Authentication, Firestore isolation rules, server-side secret isolation, rate limiting, and input validation. |
| [`TESTING.md`](./TESTING.md) | Automated unit & integration test suites, execution commands, and verified pass results. |
| [`DEPLOYMENT.md`](./DEPLOYMENT.md) | Production build, environment secrets, Firebase rules deployment, and Cloud Scheduler webhook configuration. |
| [`USER_GUIDE.md`](./USER_GUIDE.md) | End-to-end walkthrough of signing in, generating AI copy, scheduling, managing the queue, and running automations. |
| [`PROJECT_REPORT.md`](./PROJECT_REPORT.md) | Pynexia Week 4 Assignment 04 implementation report with requirement coverage and honest limitation disclosures. |
