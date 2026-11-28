# Security Specification — DGI Algérie (Tableau de Bord & Statistiques Fiscales)

## 1. Data Invariants
1. **Strict Zero-Trust Default**: All Firestore paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **Email Verification Mandate**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Assigned Roles**: A newly registered user can ONLY create their own profile with `role == 'pending'` and `active == false`, unless their verified email is the bootstrapped admin email (`nikegsminfo@gmail.com`). Users cannot elevate their own `role` or `active` status.
4. **PII Isolation**: `users/{userId}` contains `email`; `get` is restricted to `request.auth.uid == userId || isAdmin()`, and `list` is restricted strictly to `isAdmin()`.
5. **Hierarchy Integrity**: Every `diw` references an existing `dri` (`exists(/databases/.../dris/$(incoming().driId))`); every `unit` references existing `dri` and `diw`; every `declaration` references existing `dri`, `diw`, and `unit`.
6. **SVI Sub-Type Invariant**: Units with `type == 'SVI'` MUST have `sviSubType in ['RECETTE', 'INSPECTION']`; `CPI` and `CDI` units MUST have `sviSubType == 'NONE'`.
7. **Workflow & Terminal State Locking**:
   - Agents can only create declarations with `status in ['brouillon', 'soumis']`, `authorUid == request.auth.uid`, and empty validator fields.
   - Agents can only update declarations currently in `['brouillon', 'rejete']`, and cannot transition directly to `'valide'`.
   - Responsables can only update declarations currently in `'soumis'` to `'valide'` or `'rejete'`, setting `validatorUid == request.auth.uid` and only modifying validation keys (`status`, `validatorUid`, `validatorName`, `rejectionReason`, `updatedAt`).
   - Once `status == 'valide'`, no agent or responsable can modify the declaration (terminal lock; only `isAdmin()` override allowed).
8. **Temporal & Author Immutability**: `createdAt` and `authorUid` are immutable on updates; `createdAt == request.time` on create; `updatedAt == request.time` on update.
9. **Audit Immutability**: `auditLogs` are append-only (`allow update, delete: if false;`) and require `actorUid == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Elevation to Admin**: User creates `users/{uid}` with `{ role: 'admin', active: true }` -> `PERMISSION_DENIED`.
2. **Self-Role Update**: Active agent updates `users/{uid}` changing `{ role: 'dg' }` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: Request with `email: 'nikegsminfo@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
4. **PII Blanket Read / List**: Non-admin user attempts `get(/users/otherUid)` or `list(/users)` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Agent creates declaration with extra field `{ isApprovedOverride: true }` -> `PERMISSION_DENIED`.
6. **Agent Direct Validation Bypass**: Agent creates declaration directly with `{ status: 'valide' }` -> `PERMISSION_DENIED`.
7. **Author Spoofing**: Agent creates declaration with `{ authorUid: 'another-uid' }` -> `PERMISSION_DENIED`.
8. **Terminal State Tampering**: Agent or Responsable updates an already `'valide'` declaration -> `PERMISSION_DENIED`.
9. **Responsable Metric Tampering**: Responsable approves a `'soumis'` declaration while altering `popPmReel` -> `PERMISSION_DENIED`.
10. **Negative / Overflow Metric Poisoning**: Agent submits `{ popPmReel: -50 }` or `{ popPmReel: 999999999 }` -> `PERMISSION_DENIED`.
11. **ID Poisoning / Orphaned Unit**: Agent creates declaration with 500-char `declarationId` or non-existent `unitId` -> `PERMISSION_DENIED`.
12. **Audit Log Forgery or Deletion**: Any user attempts `update` or `delete` on `auditLogs/{id}` or sets `actorUid` to someone else -> `PERMISSION_DENIED`.
