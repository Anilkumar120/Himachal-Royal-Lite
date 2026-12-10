# Himachal Royale Lite — Firestore Security Specification

## 1. Data Invariants
1. Every document in `/players/{userId}` can only be read (`get`), created, or updated by the verified owner (`request.auth.uid == userId` with `request.auth.token.email_verified == true`).
2. `list` queries on `/players` are explicitly denied (`allow list: if false;`) to prevent profile enumeration/scraping; leaderboards are served from the dedicated game server.
3. `ownerUid` and `createdAt` are immutable after document creation (`incoming().ownerUid == existing().ownerUid`, `incoming().createdAt == existing().createdAt`).
4. `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
5. All string fields enforce bounded `.size()` limits, IDs match `^[a-zA-Z0-9_\-]+$`, and numeric counters (`level`, `xp`, `coins`, `wins`, `kills`) are bounded integers (`level` 1..100, non-negative stats).
6. No ghost/extra fields (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read**: `get(/players/uid_a)` without `request.auth`.
2. **Cross-user read**: `get(/players/uid_b)` signed in as `uid_a`.
3. **Collection list scraping**: `list(/players)` signed in as `uid_a`.
4. **Unverified email write**: `create(/players/uid_a)` with `email_verified: false`.
5. **Owner spoofing**: `create(/players/uid_a)` with `ownerUid: "uid_b"`.
6. **Ghost privilege field**: `create(/players/uid_a)` with extra field `isAdmin: true`.
7. **Oversized ID poisoning**: `create(/players/<150-char string>)`.
8. **Missing required field**: `create(/players/uid_a)` missing `createdAt`.
9. **Client timestamp forgery**: `create(/players/uid_a)` with client timestamp instead of `request.time`.
10. **Immutable owner mutation**: `update(/players/uid_a)` changing `ownerUid`.
11. **Immutable createdAt mutation**: `update(/players/uid_a)` changing `createdAt`.
12. **Level/type poisoning**: `update(/players/uid_a)` with `level: 999` or `displayName: <500-char string>`.
