# Security Specification — Veloce Browser

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`private`, `settings`, `bookmarks`, `history`, `passwords`, `devices`) belongs strictly to `userId` (`ownerId == request.auth.uid == userId`).
2. **Master Gate Relational Integrity**: Subcollection writes and reads require the parent `/users/{userId}` document to exist and belong to `request.auth.uid`.
3. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **PII & Secret Isolation**: User email and vault key verifier live exclusively in `/users/{userId}/private/profile`, inaccessible to any non-owner.
5. **Immutable Audit & Ownership Fields**: `ownerId` and `createdAt` cannot be modified after creation.
6. **Temporal Integrity**: `createdAt`, `updatedAt`, `visitedAt`, and `lastSyncAt` must equal `request.time`.
7. **Zero Shadow Fields & Bounded Sizes**: Every document enforces strict `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, and explicit `.size()` checks on every string.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get` on `/users/{userA}/passwords/{id}` -> MUST DENY.
2. **Owner Spoofing on Create**: User A creates bookmark under `/users/{userA}/bookmarks/bm1` with `ownerId: "userB"` -> MUST DENY.
3. **Shadow Field Injection**: User A creates bookmark with extra field `isAdmin: true` -> MUST DENY.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` writes to `/users/{uid}/settings/preferences` -> MUST DENY.
5. **Orphaned Subcollection Write**: User A creates `/users/{userA}/passwords/pw1` before `/users/{userA}` exists -> MUST DENY.
6. **Immutable Field Tampering**: User A updates bookmark attempting to change `ownerId` or `createdAt` -> MUST DENY.
7. **Client-Forged Timestamp**: User A creates history entry with `visitedAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> MUST DENY.
8. **ID Poisoning**: User A writes to `/users/{uid}/bookmarks/` with a 500-char or invalid-character ID (`../../admin`) -> MUST DENY.
9. **Value Poisoning (Denial of Wallet)**: User A writes a 50KB string into `title` or `notes` -> MUST DENY.
10. **Invalid Enum Injection**: User A sets `adBlockLevel: "disabled_hack"` or `theme: "neon"` -> MUST DENY.
11. **PII Blanket Scrape**: User B attempts `get` on `/users/{userA}/private/profile` -> MUST DENY.
12. **Unauthorized List Query**: User B attempts `list` on `/users/{userA}/bookmarks` -> MUST DENY.
