# Security Specification — Noticiáveis Firestore Rules

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified collection path is denied read and write access.
2. **Published Article Visibility**: Public readers can only `get` or `list` articles where `published == true`. Draft articles (`published == false`) are strictly restricted to verified administrators (`isAdmin()`).
3. **Admin RBAC Integrity**: Creating, updating, or deleting articles, moderating any comment, updating portal settings, and managing `/admins/{adminUid}` are strictly restricted to verified administrators (`isAdmin()`), validated via `/admins/{uid}` document lookup OR verified bootstrap email claim (`email_verified == true`).
4. **Comment Parent Gate & Identity Integrity**: Comments live under `/articles/{articleId}/comments/{commentId}` and require the parent article to exist and have `published == true`. Only authenticated, email-verified readers can create comments, and `authorUid` MUST strictly match `request.auth.uid`, with `status == 'approved'` on creation.
5. **Immutable Audit & Ownership Fields**: `authorUid`, `articleId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` are strictly validated against `request.time`.
6. **PII Isolation**: `/admins/{adminUid}` holds administrator email addresses and is only readable by the document owner (`request.auth.uid == adminUid`) or a verified bootstrap administrator.

## 2. "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow field on article create**: `{ title: "Teste", ..., isAdminOverride: true }`
2. **Unverified admin email spoof**: Auth token `{ email: "nonhu2490@gmail.com", email_verified: false }` trying to write `/articles/a1`
3. **Unverified admin@x.com spoof**: Auth token `{ email: "admin@x.com", email_verified: false }` trying to write `/articles/a1`
4. **Non-admin reading draft article**: `get /articles/draft1` where `published == false`
5. **Non-admin list without published filter**: `list /articles` with no `where('published', '==', true)` constraint
6. **ID poisoning attack**: `create /articles/${"a".repeat(200)}` or invalid chars `bad/id$1`
7. **Comment identity spoofing**: Authenticated user `uidA` creating comment with `authorUid: "uidB"`
8. **Comment status escalation**: Regular user creating comment with `status: "hidden"` or editing another user's comment
9. **Orphan comment write**: Creating comment under non-existent or unpublished `/articles/missing/comments/c1`
10. **Immutable timestamp tampering**: Updating `createdAt` or supplying client timestamp `new Date('2020-01-01')` instead of `request.time`
11. **Oversized Denial-of-Wallet string**: Comment `content` of 20,000 characters (limit 1,500)
12. **Self-assigned admin escalation**: Regular user calling `setDoc(/admins/selfUid, { role: 'admin', ... })`

## 3. Verification Matrix
All 12 attack vectors are blocked by explicit `isValidId()`, `isValidArticle()`, `isValidComment()`, `isValidAdminMember()`, `isValidPortalSettings()`, `isAdmin()`, and `request.time` gates in `firestore.rules`.
