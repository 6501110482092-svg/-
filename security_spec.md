# Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. Every workspace document (`/users/{userId}`) and subcollection document (`companies`, `customers`, `products`, `documents`) can only be read, listed, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId` and `request.auth.token.email_verified == true`).
2. Every subcollection document must have `exists(/databases/$(database)/documents/users/$(userId))` (Master Gate) or be created in the same batch/after workspace initialization (`existsAfter`), and must carry `ownerId == request.auth.uid`.
3. `ownerId` and `createdAt` are immutable after creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on create and update.
4. All document IDs (`userId`, `companyId`, `customerId`, `productId`, `documentId`) must match `^[a-zA-Z0-9_\-]+$` and be <= 128 chars.
5. `allow list` on subcollections explicitly validates `resource.data.ownerId == request.auth.uid`.
6. No arbitrary/shadow fields are allowed: `keys().hasAll(...) && keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` per action on update.
7. Array fields (`bankAccounts`, `items`) are strictly bounded (`<= 20` bank accounts, `<= 200` line items).
8. Large string fields (images/notes) are size-bounded to prevent resource exhaustion and stay within Firestore's 1MB limit.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: `request.auth == null` reading `/users/uid1/documents/doc-1`.
2. **Cross-tenant read/list**: `uid2` reading or listing `/users/uid1/documents`.
3. **Unverified email write**: `request.auth.uid == 'uid1'` with `email_verified: false` creating a document.
4. **Identity spoofing on create**: `uid1` creating `/users/uid1/customers/cust-1` with `ownerId: 'uid2'`.
5. **Shadow field injection on create**: `uid1` creating `/users/uid1/products/prod-1` with extra key `isAdmin: true`.
6. **Shadow field injection on update**: `uid1` updating document with `affectedKeys` including `ownerId` or `ghostField`.
7. **Immutable `createdAt` tampering**: `uid1` updating document with `createdAt != existing().createdAt`.
8. **Timestamp forgery**: `uid1` creating or updating document with client timestamp `updatedAt: "2026-01-01T00:00:00Z"` instead of `request.time`.
9. **ID poisoning**: `uid1` creating `/users/uid1/documents/../../../evil` or ID > 128 chars.
10. **Unbounded array / DoS**: `uid1` creating a document with 250 `items` (exceeds `<= 200`).
11. **Oversized string poisoning**: `uid1` writing a 1MB string into `documentNumber` or `name`.
12. **Query scraping without owner filter**: `uid2` attempting `list` on `/users/uid1/documents` or missing `ownerId == request.auth.uid`.
