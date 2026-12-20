# Calma — Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document under `/users/{userId}` and its subcollections (`apps`, `dailyStats`, `rewards`, `events`) can only be read, listed, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`) with verified email (`request.auth.token.email_verified == true`).
2. **Parent Existence & Master Gate**: Every subcollection write verifies that `incoming().ownerId == userId` and that document IDs satisfy `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on update must equal `request.time`.
4. **Strict Key Allowlists**: Every `create` checks `hasAll` and `hasOnly` matching `firebase-blueprint.json`. Every `update` validates the full object shape via `isValid[Entity]` and restricts mutations via `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
5. **Bounded Numerics & Strings**: Every string enforces `size()` bounds and enum/regex checks where defined; numeric counters stay within realistic finite bounds (e.g., `dailyLimitMinutes` in `5..720`, `points >= 0`).
6. **Immutable Ledger Events**: `/users/{userId}/events/{eventId}` documents are append-only (`allow update: if false`).

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`.
2. Cross-user read of `/users/u2/apps/instagram` while authenticated as `u1`.
3. Unverified email write to `/users/u1` (`email_verified: false`).
4. Shadow field injection on `/users/u1` create (`isAdmin: true`).
5. Identity spoofing on `/users/u1/apps/tiktok` (`ownerId: "u2"`).
6. ID poisoning on `/users/u1/apps/{200-char-invalid-id}`.
7. Client timestamp spoofing (`createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`).
8. Negative or oversized limit value (`dailyLimitMinutes: -50` or `999999`).
9. Invalid enum value (`strictness: "bypass_all"`).
10. Overwriting immutable `createdAt` during `/users/u1/rewards/r1` update.
11. Mutating an immutable `/users/u1/events/e1` ledger record.
12. Query scraping across users without scoping to `request.auth.uid`.
