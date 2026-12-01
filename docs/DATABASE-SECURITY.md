# Database and upload security — current repair and remaining boundaries

[Run locally](../README.md) · [System design](./SYSTEM-DESIGN.md) · [Repair log](./REPAIRS.md) · [Scheduling](./SCHEDULING.md) · [Verification](./VERIFICATION.md)

**Reconciled 1 December 2026 (Asia/Calcutta).** **Baseline** means upstream `d7e1518`; **current repair** means the inspected source after the identity, rules, runtime and worker changes. This guide is for the fictional, loopback-only **`demo-nexus-local`** sandbox and for understanding what must still change before production. It is **not a production authorization certification**.

The baseline allowed broad authenticated invitation/board writes, confused Firebase UID with application IDs, and had no tracked Storage policy. Current [Firestore rules](../firestore.rules), [RTDB rules](../database.rules.json) and [Storage rules](../storage.rules) implement the boundaries below. **All three are now wired in [firebase.json](../firebase.json)**; the earlier note that Storage still needed wiring is obsolete.

This documentation reconciliation runs no app/package commands, tests, emulators or Git operations and changes no rules/source/configuration. The parent has separately observed real local authorization and Auth/API/worker transport results. See [verification status](#7-verification-status-and-evidence-boundaries) and [VERIFICATION](./VERIFICATION.md): individual passes do not mean the combined suite, new tests, production build or final browser acceptance are all green. No original live service or credential was accessed. The fork preserves upstream history, including past credential exposures, and no license file is present; source cleanup neither revokes secrets nor creates reuse rights.

## Contents

1. [Trust contract and revocation](#1-trust-contract-and-revocation)
2. [Source and query shapes inspected](#2-source-and-query-shapes-inspected)
3. [Realtime Database policy](#3-realtime-database-policy)
4. [Firestore policy and supported queries](#4-firestore-policy-and-supported-queries)
5. [Storage policy from actual upload paths](#5-storage-policy-from-actual-upload-paths)
6. [Compatibility: resolved versus remaining](#6-compatibility-resolved-versus-remaining)
7. [Verification status and evidence boundaries](#7-verification-status-and-evidence-boundaries)
8. [Local verification environment and further acceptance](#8-local-verification-environment-and-further-acceptance)
9. [Production audit still required](#9-production-audit-still-required)

## 1. Trust contract and revocation

### Implemented identity chain

[AuthContext](../src/app/context/AuthContext.tsx), [session API](../src/app/api/session/route.ts), [session identity](../src/app/lib/session-identity.ts) and [auth policy](../src/app/lib/auth-policy.ts) now implement the issuer contract, rather than leaving it as a prerequisite for another workstream:

```mermaid
sequenceDiagram
    participant C as Browser
    participant A as Firebase Auth
    participant S as Next session server
    participant R as RTDB invitation authority
    participant D as Firebase data rules
    C->>A: Real local password sign-in or live Google sign-in
    A-->>C: ID token
    C->>S: POST idToken with exact APP_ORIGIN
    S->>A: Verify token and verified email
    S->>R: Query one active invitation by lowercase email
    S->>R: Transactionally bind firebaseUid and join bookkeeping
    R-->>S: Authoritative app ID, role and access
    S->>A: Set trusted Nexus claims
    S-->>C: HttpOnly encrypted cookie and authoritative identity
    C->>A: Force ID-token refresh
    A-->>C: Token with trusted claims
    C->>D: SDK requests only after claims refresh
    Note over S,D: Cookie is for server context; rules use the Firebase token
```

The server requires a verified Firebase email, exactly one invitation for that canonical lowercase email, accepted status/access/role, enablement and a compatible existing UID binding. The invitation transaction handles RTDB's initial uncached `null` with a safe no-op proposal so the server CAS can retry; it does not recreate a deleted invitation. Join status/date and binding are server bookkeeping, not self-editable browser profile fields.

| Claim | Meaning |
| --- | --- |
| `nexusUserId` | RTDB invitation key / legacy `invitedUserKey`; ASCII letters/digits/underscore/hyphen, 1–128 characters. **Not** `auth.uid`. |
| `nexusRole` | Canonical `ADMIN`, `Domain Expert TL`, `In-House Team TL`, `Agent Trainer TL`, `Domain Expert`, `In-House Team` or `Agent Trainer`. |
| `nexusAccess` | `Forum` or `Trainee`. |
| `nexusEnabled` | Boolean `true`, not a string or caller-selected flag. |

An authenticated Firebase account without invited claims is not authorized. Cookies, localStorage, request-body `userData`, submitted roles/author types and client permission booleans never confer rules privileges. The server ignores caller-supplied app IDs/roles/access when issuing the session. [Session-update](../src/app/api/session/update/route.ts) is a trusted refresh, not a role-edit API.

[Session configuration](../src/app/lib/session-config.ts) aligns cookie TTL, cookie `maxAge` and initial logical expiry at **24 hours**. Refresh preserves the original logical deadline. The cookie is HttpOnly, SameSite=Lax, path `/`, and Secure for live production; the explicitly isolated emulator production-build mode permits loopback HTTP. Setup generates a random secret, not a universal fallback.

Mutations require an exact `Origin` match to **`APP_ORIGIN`** and reject `Sec-Fetch-Site: cross-site`. The supported local value is **`http://127.0.0.1:3012`**, without a trailing slash. `localhost`, another port or a different scheme is not interchangeable. The code has a `request.nextUrl.origin` fallback if configuration is absent, but explicit configuration fixed a real Next internal-origin mismatch; configure the exact external HTTPS origin for any future live deployment. See [INTEGRATIONS](./INTEGRATIONS.md#csrf-policy).

### UI, server and rules are different boundaries

- [src/proxy.ts](../src/proxy.ts) replaces the removed, misplaced baseline `src/app/middleware.ts`. It locally unseals/checks the cookie for named pages; it neither makes a recursive API call nor revalidates live roles. APIs authorize themselves.
- [GlobalProviders](../src/app/_providers/GlobalProviders.tsx) initializes client permissions synchronously from the server-derived session before awaiting directory data. Missing roles never become ADMIN. [ProtectedRoute](../src/app/components/ProtectedRoute.tsx) does not turn a timeout into access granted. These are fail-closed **UX** controls, not database policy.
- [getSession](../src/app/lib/get-session.ts) rechecks the live invitation and Firebase account. [api-guard](../src/app/lib/api-guard.ts) separately checks live role/access for integrations. Admin-backed handlers/jobs bypass rules and must retain their own validation/authorization.
- Direct browser SDK access is authorized by the relevant rules and token claims, not by the Next proxy or a hidden button.

`ADMIN` additionally requires `nexusAccess == 'Forum'`. Firestore/Storage use the canonical role allowlist. RTDB privileged write branches require canonical claim `ADMIN` **and** a live invitation matching token email, `Invited`/`Joined` status, `Forum` access, `enabled != false`, `disabled != true`, and an administrative live `type`. Missing enable/disable flags remain compatible with the old invitation model. Live `admin`, `general agents` and `generalagents` aliases are recognized case-insensitively only with a trusted `ADMIN` claim. Store canonical types; surrounding whitespace is not normalized by the rules.

Both valid access classes satisfy the base invited-user gate. This repair does **not** implement a complete Forum-versus-Trainee module partition or every distinction in the client permission matrix.

### No promise of immediate revocation

- **Firestore and Storage cannot read the authoritative RTDB invitation.** Their role checks use ID-token claims. Already-issued tokens can remain usable for their remaining lifetime, and already-downloaded data is not erased by rules.
- **Session revalidation is implemented:** when reached, the server re-reads invitation/Auth state and updates or clears Nexus claims. Invalid/disabled identities fail server authorization. This is stronger than trusting stale cookie roles.
- **A direct invitation edit is still not an automatic Auth-claim update.** There is no complete trusted edit-trigger/revocation lifecycle. If a client avoids session revalidation, token refresh can reproduce previously saved claims. Do not promise access ends within one token lifetime of an RTDB edit; that requires claim synchronization/revocation first.
- RTDB privileged writes recheck the live invitation even with an old `ADMIN` claim. Self profile/presence writes also check live status/enablement. Other RTDB business reads and ordinary collaboration writes are claims-gated and are not advertised as instantly revoked.
- Firestore board membership is checked against the current board document. Removing a member who is neither immutable creator nor ADMIN blocks new protected access independently of claim refresh. Creator access remains; caches/other tabs may retain prior payloads.
- Logout destroys this application cookie, signs out the Firebase browser session and clears application caches; it is not a global refresh-token revocation mechanism. Firestore now defaults to memory cache, but [custom IndexedDB](../src/app/utils/cacheManager.ts) and other persisted stores still exist.

## 2. Source and query shapes inspected

The policy follows actual services/models rather than assuming app IDs equal Firebase UIDs:

| Source | Shape relevant to policy |
| --- | --- |
| [Board service](../src/app/boards/_services/boardService.ts), [board types](../src/app/boards/_types/board.types.ts), realtime hooks | `boards.members: string[]`, `createdBy`; membership/creator queries; per-board lists/tasks/comments. Creation writes the board first, then a child batch. |
| [Team service](../src/app/Teams/_services/team-service.ts), [team-task service](../src/app/Teams/_services/team-task-service.ts) | `teamRepresentative`, `teamMembers`, `createdBy`, linked `boardId`; top-level `team-tasks` mirrors with `teamId`, `boardId`, `boardTaskId`; per-team, board-task-only and unfiltered subscriptions coexist. |
| [Category management](../src/app/forumshift1/_services/categoriesManagementService.ts), [forum management](../src/app/forumshift1/_services/forumsManagementService.ts) | Whole `forumshift` documents with embedded `forums` maps, role arrays, access levels and management notes; category query ordered by position. |
| [Forum post queries](../src/app/forumshift1/_queries/useForumPostsQuery.ts), [PostService](../src/app/forumshift1/_services/postService.ts), [CommentService](../src/app/forumshift1/_services/commentService.ts) | `postshift` queries by location/status/author; top-level comments by post/parent. These queries do not constrain private audiences. Current writers preserve canonical fields and Timestamp objects. |
| [Legacy post page](../src/app/forums/[category]/[forumId]/[PostId]/page.tsx), [legacy composer](../src/app/forums/Components/postModal.tsx) | RTDB `post/{category}/{forum}/{post}` with app `userID`, `userType`, replies and engagement maps; similarly nested scheduled queue. New writes are canonical; old `FB_` content remains readable. |
| [User store](../src/app/stores/user-data-store.ts), [Users screen](../src/app/Users/page.tsx), [Header](../src/app/components/Header/Header.tsx) | Whole invitation/presence subscriptions after admission; per-invitation administration; presence set/onDisconnect; notifications keyed by substituted email. |
| [Data Progression queries](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts), Evals/home/report screens | Broad progression/Evals reads, `tools/fusion-360`, two shared monthly aggregate documents, and self `ClockTracker/{appUserId}/{day}/sessions` reads. |
| [RTDB worker](../functions/src/scheduling/rtdb.ts), [Firestore worker](../functions/src/scheduling/firestore.ts) | Admin-owned leases/receipts and fenced RTDB publication; same-document Firestore scheduled-status transaction. These transports bypass client rules. |

**Version label:** the arrays, embedded maps and mirror designs above largely survive from `d7e1518`. Authorization hardening is not a normalization, transaction or privacy redesign of every domain. See [SYSTEM-DESIGN data catalog](./SYSTEM-DESIGN.md#data-model-and-exact-persistence-paths).

## 3. Realtime Database policy

Root reads/writes are denied. There is **no top-level `$other` grant**, no invitation-collection write, and no ordinary self write at `invitedUsers/{id}`. Multi-location updates must be authorized at every affected path; a safe profile update cannot carry an unauthorized role sibling.

- **Invitations:** live ADMIN may create/delete records and edit role, permissions, access, status, project, board/team mappings and enablement. Required `email/type/status/access` cannot be individually removed from a surviving record. Email is immutable after creation. Ordinary users may write only their own `name`, `profileImage`, `isOnline`, `lastSeen` and `lastActivity` leaves, with primitive type/size checks. They cannot self-join, reactivate, grant access, change email or edit membership/permission fields. First-sign-in join/binding work now runs on the server.
- **Presence:** self app-ID row only, closed schema (`state`, `timestamp`, optional `lastActivity`, `deviceId`, `browser`). This retains whole-row set/onDisconnect compatibility without granting arbitrary profile fields. The wildcard here is denying validation, not authorization. Future timestamps are bounded; old disconnect timestamps remain acceptable. This still represents one row per user, not robust multi-connection presence.
- **Categories:** invited reads, live ADMIN writes per category; existing `createdBy` is retained. Embedded legacy category/forum maps are admin-managed, not comprehensively field-validated.
- **Legacy posts/replies:** self-attributed creation; owner content edits at named leaves; owner deletion; live ADMIN moderation. Surviving records retain `userID`, historical `userType`, timestamps and reply username. Ordinary parent replacement cannot rewrite another author's thread/replies/engagement. Initial posts/schedules cannot smuggle others' replies/likes/views. Per-user like/view entries are self-only.
- **Scheduled queue:** own creation/deletion or live ADMIN handling, with reserved-field guards described below. The time string is untrusted input, not proof of an eligible or timely publication. The worker validates zoned ISO time and status independently.
- **Deletion requests/reports:** self-attributed submission, live ADMIN processing. A deletion request is **not authority to delete the referenced Firestore board**: RTDB cannot cross-check that membership, so the approver/server must verify the actual resource.
- **Notifications:** recipient inbox reads, recipient read-flag update/deletion, sender-bound creation for supported mention/report/join-request shapes, live ADMIN delivery/mutation. Deletion-request notifications must reference a caller-owned request. Text/board names do not grant authority.
- **ClockTracker:** self/ADMIN reads of one user's subtree, no client writes. No audited working Attendance writer was found; Admin ingestion is a separate boundary.
- **Shared previews:** invited reads, live ADMIN writes/deletes. Ordinary clients cannot poison a global cache without an owner field. Existing ordinary-user persistence/cleanup attempts can fail even if extraction returned a local preview.
- **Unknown paths:** denied, including old RTDB `boards` migration helpers and `_scheduling_receipts` client access.

### Scheduler control fields and receipts

Client-created/replaced **surviving** `scheduled_posts/.../{id}` records must contain none of **`_scheduler`**, **`processing`**, **`processingStarted`** or **`processingError`**. The queue-level `.validate` applies even to an otherwise-authorized ADMIN client write. `_scheduling_receipts` has no client grant, and no broad ancestor grant bypasses that denial. The trusted Admin worker owns lease/retry/receipt writes.

Do not overstate this as worker-only control of every publication operation. Authorized queue deletion/cancellation remains possible (`.validate` does not run on deleted nodes), and direct authors/moderators retain allowed manual post operations. Firestore post status/publication fields are not all reserved to the worker. The worker's token/fingerprint/status rechecks fence concurrent changes; rules protection is not a comprehensive author-revocation or schedule-domain validation policy. Both browser publishers are disabled. Client lease/receipt-forgery denial is covered by the passing real-emulator suite.

## 4. Firestore policy and supported queries

| Collection/path | Reads | Writes |
| --- | --- | --- |
| `boards/{id}` | Invited member, immutable creator or ADMIN. Membership/creator-constrained queries supported; unfiltered ordinary listing denied. | Invited self-owned creation; ADMIN can provision for a representative. Creator/ADMIN manages metadata/settings/members. Creator/creation fields immutable even for ADMIN. `evalConfigs` changes ADMIN-only. |
| Board lists/tasks/task comments | Parent board access; per-board queries retained. | Collaborators manage lists and task workflow/content. Task creation binds `createdBy` with ADMIN provisioning exception; board/list references validated. Creator/board/creation identity immutable. Task deletion creator/board-manager only. Comments bind self author and parent IDs; edits/deletes self or ADMIN. |
| `teams`, `teamStats`, team evaluations | Invited, internal-wide directory/summary reads. | ADMIN only. Team creator immutable; linked board attached once, not silently retargeted. Membership/representative/configuration are administrative. Stats/evaluation parent identity immutable. |
| `team-tasks`, nested comments | ADMIN, or current team participant with current linked-board access. Ordinary queries must constrain `teamId`. | Collaboration within that boundary; parent/board/task/creator identity cannot be retargeted. Comments bind author/parents. |
| `forumshift` and legacy forums subcollection | Invited; full documents/maps returned. | ADMIN only; top-level provenance immutable. Embedded forum-map provenance remains administrator-trusted, not fully field-validated. |
| `postshift`, `comments` | Invited, including broad queries. **Not a private audience boundary.** | Self-attributed creation; immutable author/parent identity; author content edits, claim-authorized Forum ADMIN/TL moderation, self-map engagement changes and limited reply counters. Submitted roles do not grant moderation. |
| `Evals`, progression collections, `tools/fusion-360` | Invited; dashboard queries retained. | ADMIN only. Existing creator/creation fields retained where present; complex nested import/evaluation schemas still need validation. |
| `Monthly_Data/Monthly_User_Performance`, `Monthly_Data/Highest_value_Parameters` | Invited; shared whole aggregate documents. | ADMIN only. |
| Everything else | Denied | Denied, including legacy `team-task-comments`, client `work_sessions`, unknown subcollections and ungranted collection groups. Admin SDK is unaffected. |

Private-board authorization does **not** come from `isDefault`, `assignedTo`, submitted roles or membership claimed in a profile. A team-task mirror cannot grant access to a linked private board just because the caller can read the broadly visible team directory. Those checks do not make mirror updates transactional or guarantee eventual convergence.

**Deliberate internal-wide visibility remains:** invitation directory (stored emails/roles/permissions and other fields), presence, forum/category metadata and management notes, forum posts/comments including private/draft/pending/scheduled content, RTDB schedules, team/evaluation summaries/stats, progression/Evals data, whole monthly performance aggregates and preview metadata. Do not store confidential production data there assuming `privacy.sharedWith`, `accessLevel`, client filtering or obfuscation enforces a read ACL. Rules are not query-result filters; private audiences need corresponding schemas/queries.

Field allowlists and provenance checks are partial domain validation. For example, collaborator task updates do not establish per-assignee completion correctness or trustworthy telemetry, and counters/moderation/import maps still need deeper contracts. Broad administrator access is not a substitute for validation or auditing.

## 5. Storage policy from actual upload paths

Only these layouts are allowed; unknown folders, recursive fallback access and bucket listing are denied. Rules-authorized reads are invited **get** operations, not anonymous reads. Token-bearing URL behavior is a separate boundary below.

| Upload layout | Maximum object size | Ownership behavior |
| --- | --- | --- |
| `uploads/{filename}` — legacy composer | 10 MiB | Invited creation; bound existing owner metadata or ADMIN for replace/delete. |
| `posts/{filename}` — current composer, before post exists | 10 MiB | Same flat-path policy. |
| `posts/{postId}/{filename}` — PostService after post exists | 10 MiB | ADMIN or Firestore post author creates. Post author, bound metadata owner or ADMIN replaces/deletes. |
| `Board Management/attachments/{filename}` — board upload services | 50 MiB | Invited creation; bound owner/ADMIN replace/delete. |
| `Board Management/link-previews/{taskId}/{urlHash}/{filename}` | 5 MiB | Raster images only; same owner checks. `taskId` can be `temp-task`, not a trustworthy board authorization key. |

**Repair caught by real transport:** every create rule now explicitly requires **`resource == null`**. A new-upload permission must not authorize overwriting an existing object and bypass its owner/admin update policy. This guard was added after a real-emulator overwrite check; a rule's method label alone was not sufficient evidence. Existing-object updates still require ownership/admin and stable ownership metadata.

Allowed filename extensions **and** MIME metadata cover JPEG/PNG/GIF/WebP raster images, PDF, text/Markdown/CSV/JSON and non-macro OOXML DOCX/XLSX/PPTX. Empty files, HTML, SVG, JavaScript, XML, archives, installers, legacy Office/macro types and generic binary MIME types are rejected, including for ADMIN. These are size/metadata checks, **not MIME sniffing, malware scanning or proof the bytes are safe**.

Current flat-path upload calls supply no uploader metadata. Allowed files remain upload-compatible, but **member replacement/deletion of those ownerless objects is intentionally denied**; ADMIN can clean them up. A future uploader can provide both fields at creation:

```js
customMetadata: {
  nexusUserId: trustedAppUserId, // must equal the signed app-ID claim
  firebaseUid: firebaseAuthUser.uid // must equal the Firebase principal
}
```

Both fields must match the caller to establish self ownership. Existing ownership cannot be adopted/changed later; incoming metadata is not proof of ownership of an existing object. For nested post files, remove the attachment before deleting its post if relying on post-author permission.

**Confidentiality remains unresolved:** flat/shared layouts lack reliable board/audience keys. Another invited user who knows a path can fetch its object even without access to the private board document. The app also uses `getDownloadURL`; token-bearing download URLs are **bearer capabilities**, not equivalent to rules-protected authenticated reads. New rules neither revoke historical tokens nor make distributed links private. Production private attachments require scoped resources/metadata, server-validated delivery/token management, retention and scanning.

## 6. Compatibility: resolved versus remaining

Do not weaken rules to disguise client mismatches. The following separates repaired compatibility defects from ongoing inherited workflow problems.

### Resolved in current source

| Historical finding | Current repair | Remaining qualification |
| --- | --- | --- |
| Login read all invitations and wrote join status before trusted claims | Server owns unique invitation lookup, UID binding and join fields; client refreshes token before business-data work | Revocation/unique invitation administration still needs a full lifecycle |
| Generic `encryptObject` encoded authorization/query fields and flattened Timestamp/FieldValue objects | [Compatibility helper](../src/app/utils/encryption.ts) writes inputs unchanged and backward-decodes `FB_` through plain maps/arrays only, preserving SDK/date/file prototypes | Historical encoded stored fields and malformed timestamp maps still require migration; new writes are **not** still being encoded |
| Browser checkers could publish/delete another author's queue item or race the worker | Both [legacy](../src/app/forums/Components/ScheduledPostsChecker.tsx) and [new](../src/app/forumshift1/_components/Posts/ScheduledPostsChecker.tsx) checkers are no-ops; trusted worker supports both schemas, locally once/minute | Native root adapter uses `/`; emulator tests verify denial of forged reserved fields/receipts. Production operation is separate. |
| Storage policy existed without emulator wiring; overwrite could pass create permission | firebase.json now loads Storage rules; all create branches require `resource == null` | Private delivery and ownerless upload cleanup are not solved |
| Permission loading depended on directory fetch/fallbacks; persistent Firestore disk cache | Session-derived permissions initialize synchronously before asynchronous directory work; missing/slow state fails closed; Firestore defaults to memory; login/logout clear application caches | Custom IndexedDB/persisted stores and old browser identity consumers remain |

### Remaining compatibility and source risks

1. **Creator versus transferable team owner:** [TeamService](../src/app/Teams/_services/team-service.ts) changes a board's `createdBy` when transferring representative. Rules deny that even for ADMIN; an earlier team update may already have committed. Preserve provenance and design a separate controlled ownership-transfer operation. ADMIN provisioning on behalf of a representative is allowed only at creation.
2. **Legacy task helpers/copies:** `createTaskWithPreviews` uses `createdBy: 'system'`; ordinary clients cannot claim it. Copying others' task creators can also fail. New entities need actual caller provenance or a deliberate ADMIN provisioning flow. Malformed historical parent/list/creator fields require migration, not fallback authorization.
3. **Team-task queries/mirrors:** ordinary unfiltered all-team reads and boardTaskId-only mirror lookups do not prove team/board access. Scope by authorized `teamId` or use trusted maintenance. ADMIN versions remain possible. Team administration/evaluation fields are ADMIN-only even where an inherited TL-facing UI offers them. Access rules do not reconcile divergent task copies.
4. **Private-board discovery:** nonmembers cannot read a private board just to discover its name/owner for an “ask for invite” screen. Use a sanitized discovery/request endpoint, not broader board reads.
5. **Notification shapes/keys:** some acceptance/task notification shapes lack sender binding and require an ADMIN/server writer. Dot-to-underscore email keys are **not injective** (`a.b` and `a_b` can collide); migrate to stable invitation IDs. Validate multi-dot replacement semantics and real recipient/resource authorization before claiming production inbox privacy.
6. **Uploads/cleanup:** UI lists still include types the rules intentionally reject (SVG/DMG/ZIP/XML/old Office), and some legacy UI assumes unlimited ADMIN size. SVG/ICO previews and ownerless overwrite retries can fail. Do not swallow member cleanup denials and promise bytes were removed.
7. **Shared preview cache:** ordinary clients' global cache persistence/cleanup is still ADMIN-only. Browser Microlink extraction is separate from opt-in server integrations and can disclose submitted URLs; a client rate counter is not trusted egress or quota control.
8. **Global configs/imports and forum semantics:** admin writes remain possible without full nested domain validation; replacements dropping immutable provenance can fail. Author/manual post status changes remain allowed, and scheduling is not moderation approval or execution-time author revalidation.
9. **HTML/diagnostics:** board-comment rendering now applies DOMPurify's HTML profile, with a stored-HTML browser regression. The [debug-session page](../src/app/debug-session/page.tsx) is retired and its proxy path returns 404. These targeted fixes do not constitute a complete audit of every inherited HTML renderer or log.

## 7. Verification status and evidence boundaries

[VERIFICATION.md](./VERIFICATION.md) is the authoritative ledger for exact counts, commands and versions. The combined emulator suite has passed: anonymous/uninvited denial, profile escalation, live-admin checks, private boards, team mirrors, admin provisioning, unknown paths, Storage, scheduler-field denial, real Auth/session/claim issuance, forged-role rejection, disabled integrations, logout and both scheduling transports. The earlier debug-GET mismatch was fixed and rerun. Production builds pass; browser acceptance and remaining audit findings are listed separately. This is not a complete production-security certification.

### What each test layer can establish

| Layer | Scope | Not established by it |
| --- | --- | --- |
| Offline [rules tests](../tests/database-rules.test.mjs) | RTDB expression parsing/predicates with synthetic snapshots and ancestor grants; static Firestore/Storage guardrails | Full Firebase evaluation/query proof, listener/atomic/deletion semantics or native transport |
| Opt-in emulator rules groups in the same file | Real Firestore/RTDB/Storage transport with **mock emulator tokens**; fixture setup via Admin, authorization assertions via clients | Authentic token issuance/cookie chain, production IAM/indexes, or all UI flows |
| [Runtime emulator suite](../tests/runtime-emulator.test.mjs) | Real fictional Auth accounts, Next session/claims, API/SDK boundaries and native worker transport | Live enterprise providers, full revocation lifecycle, public deployment or final browser acceptance |
| [Worker fixtures](./CODEBASE.md#repair-test-inventory--presence-is-not-a-pass) | Injected clock/transactions, failures, races, leases, receipts, backoff and guards with network blocked | Actual SDK quirks or cloud execution without separate transport checks |

A connection error is never accepted as permission denial. Passing local fixtures do not validate every per-field invariant, forum audience, attachment URL, old writer, cached/offline transition or production service-account permission.

## 8. Local verification environment and further acceptance

Use the guarded setup and test entry points in [README](../README.md#test-commands), not the former generic `8080`/`9000`/`9199` examples. [scripts/test-emulators.mjs](../scripts/test-emulators.mjs) loads the current local environment and opts into the suites; it does not start emulators or deploy rules.

| Setting/service | Current value |
| --- | --- |
| Project / RTDB namespace | `demo-nexus-local` / `demo-nexus-local-default-rtdb` |
| Application / exact `APP_ORIGIN` | `http://127.0.0.1:3012` |
| Auth | `127.0.0.1:9095` |
| Firestore | `127.0.0.1:8085` |
| RTDB | `127.0.0.1:9005` |
| Storage | `127.0.0.1:9195` |
| UI / hub / logging / Firestore websocket | `4015` / `4415` / `4515` / `9155`, all loopback |

The rules suite requires explicit opt-in and loopback endpoints, rejects foreign project IDs before SDK initialization, uses the demo namespace/bucket and fictional run-prefixed fixtures, and does not clear whole databases. Admin is only fixture setup/cleanup authority, not evidence a client was allowed. Do not copy original exports into this environment or expose emulator ports publicly.

### Further acceptance, not a list of completed tests

- Preserve the passing combined suite, including debug-endpoint retirement and scheduler-field denial, while extending coverage beyond the listed acceptance cases.
- Exercise real listeners, offline-to-online transitions, multi-tab state, onDisconnect, multi-path updates, parent set/remove and deletion of required fields. `.validate` is skipped on deleted RTDB nodes; parent authorization matters.
- Extend real session tests for duplicate/mixed-case invitations, changed email/UID binding, stale claims through direct SDK use, account disable/delete, role/access edits, and missing legacy flags. Test last-admin and uniqueness policies on a trusted server; rules do not supply them.
- Test member/creator/nonmember board queries and listeners, membership removal with caches, welcome-task batches, moves/copies, comment sanitization, cross-board reference tampering and attachment cleanup.
- Exercise team/board membership drift, per-team versus all-team subscriptions, mirror completion/update/delete failures, representative transfer and deleted-team cleanup. Do not use orphan access as a permission shortcut.
- Test both forum composers and service-class paths, ordinary/moderator actions, parent/author tampering, engagement maps, manual/scheduled transitions and historical encoded fixtures. Explicitly accept or redesign broad internal visibility rather than calling it private.
- Extend Storage acceptance across every layout/depth, boundary size and +1 byte, MIME/extension combinations, unknown folders/listing, ownerless retries/deletes, forged/changed ownership, nested post deletion order and **download-token behavior**. A token URL fetch is not proof authenticated rules were exercised.

## 9. Production audit still required

Before handling confidential/real data: redesign private forum audiences and queries; replace email-keyed inboxes; bind attachments to authorization resources and controlled delivery; validate nested forum/evaluation/import schemas; define per-assignee completion/history integrity and trusted counters; reconcile task mirrors; validate notifications against actual resources; synchronize/revoke Auth claims on invitation edits; enforce unique invitations and last-admin policy; address account-specific caches/other tabs; add sanitization, scanning, rate limits, quotas, audit/retention and operational recovery; and audit all Admin SDK APIs/jobs/ingestion.

The repair establishes useful **local identity, board and upload boundaries**, not comprehensive production privacy, instantaneous revocation, per-field validation or complete workflow consistency. Read [TRADEOFFS](./TRADEOFFS.md) for the design alternatives rather than treating security-rule compatibility as proof every inherited feature is complete.
