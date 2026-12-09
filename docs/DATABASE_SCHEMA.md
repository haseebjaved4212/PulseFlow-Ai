# Database Schema & Firestore Security Rules

PulseFlow AI stores all user workspace state in Cloud Firestore (`ai-studio-pulseflowai-6a6a927b-c2c6-479c-b71e-683d007f2847` under Firebase project `prime-sublime-cr8gb`), defined formally in `/firebase-blueprint.json` and enforced on every request by `/firestore.rules`.

## Collections Overview

All 8 collections enforce strict per-user isolation (`userId == request.auth.uid`):

### 1. `users/{userId}`
- **Purpose**: User profile, display preferences, timezone, theme (`dark` | `light`), and one-time seeding guard (`seeded: boolean`).
- **Key Fields**: `userId`, `email`, `displayName`, `photoURL`, `timezone`, `theme`, `seeded`, `createdAt`, `updatedAt`.
- **Rules**: Owner-only `get`, `create`, `update`. `userId` and `createdAt` are immutable. `seeded` can only transition `false -> true` (prevents re-seeding loops). `list` and `delete` are denied.

### 2. `posts/{postId}`
- **Purpose**: Complete social media post lifecycle records.
- **Key Fields**: `userId`, `title`, `content`, `platform` (`linkedin` | `instagram` | `facebook` | `x`), `status` (`draft` | `pending_review` | `scheduled` | `publishing` | `published` | `failed` | `cancelled`), `scheduledAt`, `timezone`, `hashtags[]`, `mediaUrls[]`, `aiGenerated`, `publishMode` (`none` | `demo` | `live`), `externalPostId`, `errorMessage`, `publishedAt`, `createdAt`, `updatedAt`.
- **Rules**: Owner-only CRUD. `list` requires bounded query (`limit <= 150`). Content length bounded up to `63206` chars; hashtags max 30; mediaUrls max 10. **Terminal Lock**: once `status == 'published'`, `update` is denied by `firestore.rules` (users duplicate published posts to create editable drafts).

### 3. `scheduledJobs/{jobId}`
- **Purpose**: User-visible mirror of scheduled publishing jobs linked to `posts/{postId}`.
- **Key Fields**: `userId`, `postId`, `idempotencyKey`, `platform`, `scheduledFor`, `status` (`queued` | `processing` | `completed` | `retrying` | `failed` | `cancelled`), `attempts`, `maxAttempts`, `nextRetryAt`, `lastError`, `resultMode`, `createdAt`, `updatedAt`.
- **Rules**: On create, verifies relational ownership of the referenced post via `existsAfter(/databases/$(database)/documents/posts/$(postId))` and `getAfter(...).data.userId == uid` so atomic batch seeding and post creation succeed without orphaned jobs.

### 4. `automations/{ruleId}`
- **Purpose**: User-configurable workflow automation rules (`content_repurposing`, `ai_hashtags`, `queue_assistant`, `best_time_assistant`).
- **Key Fields**: `userId`, `type`, `name`, `description`, `trigger`, `action`, `enabled`, `configSummary`, `targetPlatforms[]`, `preferredHour`, `runs`, `lastExecutedAt`, `lastError`, `createdAt`, `updatedAt`.
- **Rules**: Owner-only CRUD, `type` is immutable after creation, `runs` cannot decrease.

### 5. `automationLogs/{logId}`
- **Purpose**: Immutable audit trail of every automation run (`success`, `failed`, `skipped`) with `idempotencyKey` and `itemsAffected`.
- **Rules**: Owner-only `list` (max 60), `get`, and `create` (verifies referenced `automations/{ruleId}` belongs to the caller). `update` and `delete` are denied (append-only audit log).

### 6. `activityLogs/{logId}`
- **Purpose**: Workspace-wide chronological event stream powering the Dashboard Activity Feed and Analytics AI run count.
- **Key Fields**: `userId`, `eventType`, `title`, `detail`, `platform`, `createdAt`.
- **Rules**: Owner-only `list` (max 80), `get`, and `create`. `update` and `delete` are denied (append-only audit log).

### 7. `brandSettings/{userId}`
- **Purpose**: Per-user brand voice configuration injected into Gemini prompts.
- **Key Fields**: `userId`, `brandName`, `brandDescription`, `targetAudience`, `preferredTone`, `writingGuidelines`, `preferredLanguage`, `brandKeywords[]`, `restrictedPhrases[]`, `defaultHashtags[]`, `createdAt`, `updatedAt`.
- **Rules**: Document ID must equal `request.auth.uid`. Owner-only `get`, `create`, `update`.

### 8. `templates/{templateId}`
- **Purpose**: Reusable prompt templates loadable inside the AI Copy Studio.
- **Key Fields**: `userId`, `name`, `category`, `platform`, `tone`, `topicTemplate`, `descriptionTemplate`, `ctaPreference`, `createdAt`, `updatedAt`.
- **Rules**: Owner-only CRUD with bounded `list` (`limit <= 50`).

## Verification

Security rules are statically linted with `@firebase/eslint-plugin-security-rules`:

```bash
npm run lint:rules
```

The deployed rules pass with zero errors and zero warnings.
