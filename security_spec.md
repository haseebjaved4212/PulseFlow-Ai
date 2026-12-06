# PulseFlow AI — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict User Ownership**: Every document in `users`, `posts`, `scheduledJobs`, `automations`, `automationLogs`, `activityLogs`, `brandSettings`, and `templates` belongs to exactly one verified user (`request.auth.uid`). No authenticated user may read, list, update, or delete another user's records.
2. **PII Isolation**: `/users/{userId}` contains email PII. `list` is strictly forbidden, and `get`/`create`/`update` require `request.auth.uid == userId` with verified email.
3. **Referential Integrity**: A `scheduledJob` cannot be created unless its referenced `/posts/{postId}` exists and is owned by `request.auth.uid`. An `automationLog` cannot be created unless its referenced `/automations/{ruleId}` exists and is owned by `request.auth.uid`.
4. **Immutable Audit Trails**: `automationLogs` and `activityLogs` are append-only (`update` is denied).
5. **Terminal State Locking**: Once a `scheduledJob` reaches `status == 'completed'`, it cannot be mutated. Once a `post` reaches `status == 'published'`, its status/publishing fields cannot be reverted back to `scheduled` or overwritten.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
7. **Volumetric & Key Guarding**: All IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings and arrays enforce strict `.size()` bounds, and every create/update checks exact allowed keys (`hasAll` + `hasOnly` / `affectedKeys().hasOnly`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Create**: Creating `/posts/p1` with `userId: "victim-uid"` while signed in as `"attacker-uid"`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Creating `/posts/p1` when `request.auth.token.email_verified == false`. Expected: `PERMISSION_DENIED`.
3. **Cross-Tenant PII Read**: `get(/users/victim-uid)` while signed in as `"attacker-uid"`. Expected: `PERMISSION_DENIED`.
4. **Unscoped Collection List**: `list(/posts)` without matching `resource.data.userId == request.auth.uid`. Expected: `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Creating or updating `/posts/p1` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Owner Reassignment Update**: Updating `/posts/p1` to change `userId` from `"user-a"` to `"user-b"`. Expected: `PERMISSION_DENIED`.
7. **Orphan Scheduled Job**: Creating `/scheduledJobs/j1` pointing to a non-existent or victim-owned `postId`. Expected: `PERMISSION_DENIED`.
8. **Backdated Timestamp Spoofing**: Creating `/posts/p1` with client-supplied `createdAt` not equal to `request.time`. Expected: `PERMISSION_DENIED`.
9. **Terminal Job Mutation**: Updating `/scheduledJobs/j1` after `existing().status == 'completed'`. Expected: `PERMISSION_DENIED`.
10. **Audit Log Tampering**: Updating `/activityLogs/a1` or `/automationLogs/l1`. Expected: `PERMISSION_DENIED`.
11. **Oversized Array / String Poisoning**: Creating `/posts/p1` with `hashtags.size() > 30` or `title.size() > 160` or an invalid path ID `../../../etc`. Expected: `PERMISSION_DENIED`.
12. **Published Post Reversion**: Updating `/posts/p1` when `existing().status == 'published'` to set `status: 'scheduled'`. Expected: `PERMISSION_DENIED`.
