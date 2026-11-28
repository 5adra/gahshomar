# Security Specification — Gahshomar Jalali Planner

## 1. Data Invariants & Master Source of Truth
- **Users (`/users/{userId}`)**: Each authenticated user with a verified email owns exactly one profile document keyed by their Firebase Auth UID (`userId == request.auth.uid`). PII (`email`, `displayName`, `photoURL`) is strictly readable and writable only by its owner. No list queries on `/users` are permitted.
- **Planner Items (`/users/{userId}/items/{itemId}`)**: Every planner item belongs strictly to its parent user (`/users/{userId}`). Single-document writes enforce the Master Gate (`exists(/databases/$(database)/documents/users/$(userId))`) and `incoming().userId == request.auth.uid == userId`. List queries strictly enforce `isSignedIn() && isOwner(userId) && resource.data.userId == request.auth.uid` without `get()`/`exists()` lookups.
- **Immutability & Temporal Integrity**: `id`, `userId`, `uid`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
- **Bounded Collections**: `subtasks` capped at `<= 30`; `completedOccurrenceKeys` capped at `<= 200`; `recurrence.daysOfWeek` capped at `<= 7`; all strings enforce strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: Unauthenticated client attempts `get` or `create` on `/users/uid1/items/item1`.
2. **Cross-user read (PII leak)**: Authenticated user `uid2` attempts `get` on `/users/uid1`.
3. **Cross-user item read/list**: Authenticated user `uid2` attempts `list` on `/users/uid1/items`.
4. **Identity spoofing on create**: Authenticated user `uid1` creates `/users/uid1/items/item1` with `userId: "uid2"`.
5. **Shadow field injection on create**: User `uid1` creates item including ghost field `isAdmin: true` or `role: "superadmin"`.
6. **Shadow field injection on update**: User `uid1` updates item adding `ghostFlag: true`.
7. **Unverified email write**: Authenticated user with `email_verified: false` attempts to create or update an item.
8. **Immutable field tampering**: User `uid1` updates item trying to alter `createdAt` or `userId` or `id`.
9. **Client-forged timestamp**: User `uid1` creates item with `createdAt` set to a past client timestamp instead of `request.time`.
10. **ID poisoning / oversized path**: User `uid1` attempts create with `itemId` containing invalid characters or length > 128 (`"../evil$id"`).
11. **Array exhaustion / Denial of Wallet**: User `uid1` attempts create/update with `subtasks` array of 35 items (> 30) or `notes` > 2000 chars.
12. **Orphaned subcollection write**: User `uid1` attempts to create an item under `/users/uid1/items/item1` before `/users/uid1` profile document exists.
