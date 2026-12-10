# Nexus system design — what the source actually implements

[Run locally](../README.md) · [Codebase and inventory](./CODEBASE.md) · [Tradeoffs](./TRADEOFFS.md) · [Repairs](./REPAIRS.md) · [Verification](./VERIFICATION.md)

## Scope and evidence

This is a source-based explanation reconciled on **1 December 2026 (Asia/Calcutta)** with the current repair branch, [README](../README.md) and [REPAIRS](./REPAIRS.md). **Baseline** means upstream `d7e15187fecb5711b3b39e5953d4596959efe70b` (the original 560-file inventory); **current repair** means the inspected implementation after the changes below. Local links open the current files, not frozen baseline source.

The repair changes identity/rules, local isolation, integration boundaries, scheduling, canonical writes and routing while retaining most feature/data structures. **Implementation is not full acceptance:** the combined local-emulator suite and production builds pass, while exact browser scope, dependency findings and remaining production/provider gaps are recorded in [VERIFICATION](./VERIFICATION.md).

Terminology used throughout:

- **Implemented:** executable logic is present and its callers/data paths were inspected; this does not mean it passed a runtime test.
- **Baseline defect:** a historical mismatch; an adjacent repair note says whether it changed. **Remaining limitation** describes a current gap, not a demonstrated exploit or measured outage.
- **Not found / aspirational:** a presentation claim is not supported by the inspected implementation.
- **Design inference / recommendation:** this guide's analysis, **not a statement of the original author's intent**.

No original passwords, tokens, employee records, project identifiers or private service URLs are reproduced or used. No original live service was accessed. The fork retains upstream history, including past credential exposure, and has no license file; current source cleanup neither revokes secrets nor grants redistribution rights. See [attribution and history](../README.md#attribution-and-sensitive-history).

## Contents

1. [Architecture in one page](#architecture-in-one-page)
   - [Current repair architecture](#current-repair-architecture)
   - [Local runtime and framework compatibility](#local-runtime-and-framework-compatibility)
2. [Runtime and trust boundaries](#runtime-and-trust-boundaries)
3. [Authentication, identity, and authorization](#authentication-identity-and-authorization)
4. [Data model and exact persistence paths](#data-model-and-exact-persistence-paths)
5. [Feature workflows](#feature-workflows)
6. [Cache and state layers](#cache-and-state-layers)
7. [Failure, concurrency, and consistency](#failure-concurrency-and-consistency)
8. [Scaling and cost model](#scaling-and-cost-model)
9. [Presentation claims versus source](#presentation-claims-versus-source)
10. [Verification boundaries and platform references](#verification-boundaries-and-platform-references)
11. [Caching deep dive and a FastAPI PostgreSQL alternative](#caching-deep-dive-and-a-fastapi-postgresql-alternative) — current-source audit, cache candidates, TTL/invalidation, SQL/API/React examples, migration map, production failure cases and tests

## Architecture in one page

Nexus is a **Next.js App Router application with a Firebase-heavy browser data plane**, plus a small set of Next route handlers and a separate Firebase Functions package. The baseline used Next 14; the repair targets **Next 16.4.6 with React 18 retained**. It is not a conventional backend where all business reads and writes pass through REST controllers.

The main runtime pieces are:

| Piece | Actual responsibility | Evidence |
| --- | --- | --- |
| Next request proxy | Early encrypted-cookie/expiry check for named page routes; no recursive HTTP session lookup and no API redirect | [src/proxy.ts](../src/proxy.ts) |
| Next server components | Root HTML/metadata, cookie-session read, serialization of a session summary into client context | [Root layout](../src/app/layout.tsx), [server session provider](../src/app/_providers/SessionProvider.tsx) |
| Browser React application | Screens, workflow orchestration, Firebase SDK queries/writes/listeners, much of authorization UX, chart calculation, imports/exports | [ClientLayout](../src/app/ClientLayout.tsx), [board service](../src/app/boards/_services/boardService.ts), [team service](../src/app/Teams/_services/team-service.ts) |
| Next route handlers | Session lifecycle; email, Metabase, Zoho, and video-metadata adapters | [API map](./CODEBASE.md#http-route-handlers) |
| Firebase Auth | Real emulator email/password sign-in locally, Google in live mode; server-issued claims authorize SDK access separately from the application cookie | [AuthContext](../src/app/context/AuthContext.tsx), [session identity](../src/app/lib/session-identity.ts) |
| Firestore | Boards, tasks, teams, newer forums, evaluations, distribution metrics, monthly-report inputs | [Client Firebase initialization](../src/app/utils/init-firebase.ts), [schema below](#firestore) |
| Realtime Database (RTDB) | Invitations/directory, presence, older forums, notifications, scheduling queue, preview cache, a clock-session read path | [User store](../src/app/stores/user-data-store.ts), [legacy forum context](../src/app/context/ForumContext.tsx) |
| Cloud Storage | Uploaded attachments and copied link-preview assets | [Post composer](../src/app/forumshift1/_components/Posts/postModal.tsx), [preview service](../src/app/boards/_services/linkPreviewService.ts) |
| Trusted worker | Admin-SDK RTDB lease/receipt publication and Firestore document transactions; local runner ticks once per minute, deployed schedule requires separate deployment | [Function entry](../functions/src/index.ts), [scheduler](../functions/src/schedulePost.ts), [local supervisor](../scripts/local.mjs) |

### Current repair architecture

The diagram shows the **current responsibility boundaries**, not proof of a production deployment. In the default sandbox every Firebase arrow targets loopback emulators; named server integrations are disabled.

```mermaid
flowchart LR
    subgraph Browser["Browser — untrusted client"]
        UI["React screens and permission UX"]
        State["Contexts, Zustand, Redux, React Query"]
        SDK["Firebase Web SDK with refreshed claims"]
        Local["Custom IndexedDB and browser storage"]
        UI --> State
        State --> SDK
        State <--> Local
    end
    subgraph Next["Next 16.4.6 server boundary"]
        Gate["proxy.ts — cookie gate only"]
        RSC["Root layout and live session reader"]
        API["Session and guarded integration APIs"]
        Admin["Server-only Firebase Admin SDK"]
        Gate --> RSC
        RSC --> Admin
        API --> Admin
    end
    subgraph Firebase["Firebase — demo-nexus-local emulators by default"]
        Auth["Auth and trusted custom claims"]
        FS["Firestore and membership rules"]
        RT["RTDB — invitations, posts, leases, receipts"]
        ST["Storage and upload rules"]
    end
    UI -->|page requests| Gate
    RSC -->|serialized session summary| State
    UI -->|cookie and JSON requests| API
    SDK <--> Auth
    SDK <--> FS
    SDK <--> RT
    SDK <--> ST
    Admin -->|verify identity and synchronize claims| Auth
    Admin -->|authoritative invitation binding and recheck| RT
    Admin -->|opt-in privileged import| FS
    API -. explicit opt-in only .-> External["SMTP, Metabase, Zoho, YouTube oEmbed"]
    UI -. separate inherited preview path .-> Preview["Microlink and asset hosts"]
    Runner["Local supervisor — minute tick"] --> Jobs["Trusted Admin worker"]
    Cloud["Cloud Scheduler if separately deployed"] -.-> Jobs
    Jobs -->|fenced root CAS| RT
    Jobs -->|per-document transaction| FS
```

The SDK arrows bypass Next.js. This remains deliberate: direct Firebase access requires rules that express the real policy. Current rules protect invitation authority and board boundaries, but **do not** establish confidential forum audiences or private bearer-token downloads. The inherited browser Microlink path is not one of the guarded server integrations; the seeded board disables previews. Do not read “integrations off” as a universal egress firewall.

### Local runtime and framework compatibility

[scripts/local.mjs](../scripts/local.mjs) checks occupied ports without stopping other processes, obtains a guarded local environment, starts/imports Auth/Firestore/RTDB/Storage, seeds only missing fictional records, starts Next, and invokes the built worker immediately and then once per minute without overlapping local passes. Graceful shutdown exports to ignored `.nexus/emulator-data/`; force-kill/power loss is not a backup strategy. Next-only startup and Emulator Suite alone do not supply the scheduler clock.

| Service | Current loopback address |
| --- | --- |
| Application / exact `APP_ORIGIN` | `http://127.0.0.1:3012` |
| Emulator UI | `127.0.0.1:4015` |
| Auth / Firestore / RTDB / Storage | `127.0.0.1:9095` / `127.0.0.1:8085` / `127.0.0.1:9005` / `127.0.0.1:9195` |
| Hub / logging / Firestore websocket | `127.0.0.1:4415` / `127.0.0.1:4515` / `127.0.0.1:9155` |

Project: **`demo-nexus-local`**. RTDB namespace: **`demo-nexus-local-default-rtdb`**. [Local environment template](../.env.local.example) aligns client and Admin hosts; [firebase.json](../firebase.json) wires all three rules files. The runner sets `APP_ORIGIN` to the exact chosen `127.0.0.1` application port (`NEXUS_PORT` override). `localhost`, another port, a trailing slash or another scheme is not equivalent for mutation checks. Production needs its own exact HTTPS origin, credentials/project and reviewed policies, not the demo configuration.

The runtime is **Next 16.4.6 + React/React DOM 18.3.1**: React 18 is retained for inherited UI compatibility and produces a deprecation warning; React 19 remains a deliberate future migration. [package.json](../package.json) selects Webpack explicitly, while [next.config.js](../next.config.js) bounds build concurrency and strips routine production console logs. Production builds and scoped browser workflows pass; compatible dependency updates do not mean universal security. See [VERIFICATION](./VERIFICATION.md) for exact results and remaining audit findings.

## Runtime and trust boundaries

### Entry and provider composition

[Root layout](../src/app/layout.tsx) declares `dynamic = 'force-dynamic'` because it reads cookies. Its session provider calls [getSession](../src/app/lib/get-session.ts), then [SessionClientProvider](../src/app/_providers/SessionClientProvider.tsx) receives the selected session fields. The root does not server-fetch the boards, teams, forums, or report datasets.

[ClientLayout](../src/app/ClientLayout.tsx) nests:

```text
Redux Provider (src/dump/states)
  LoadingProvider
    AuthProvider
      AuthGuard
        GlobalProviders
          ForumProvider (legacy RTDB categories/counts)
            Header + current route
```

[template.tsx](../src/app/template.tsx) is now provider-independent because Next also renders it on standalone error routes. Legacy Redux modals moved to [LegacyModals](../src/app/components/LegacyModals.tsx) inside ClientLayout; obsolete storage-cookie session checks were removed. Therefore `src/dump` is **not entirely dead code**: some store slices/modal dependencies remain imported, although its route-looking directories are not App Router routes. [global-error.tsx](../src/app/global-error.tsx) is a standalone provider-free recovery page.

Feature layouts add separate providers: boards and home have React Query clients; Teams has its own Query provider; Data Progression has Query + Zustand/context; Evals has a custom singleton/context rather than a uniform React Query read layer; `forumshift1` has a Query provider and snapshot-backed hooks.

### Where trust actually changes

| Boundary | What can be trusted | What must not be treated as authority |
| --- | --- | --- |
| Browser → Firebase Auth | A successfully validated identity token identifies a Firebase principal | A React role, localStorage value, invited-user key, or caller-supplied author field |
| Browser → Firestore/RTDB | Rules evaluate `request.auth` / `auth` and server-visible data | A client `where(...)` clause or hidden button as authorization |
| Browser → Next handler | A properly verified token/session plus a trusted authorization lookup | Arbitrary `userData`, role updates, provider tokens, destination domains, or employee objects |
| Next/Admin → Firebase | Admin is a privileged server credential boundary | The expectation that Firestore client rules protect an Admin write |
| Browser → Storage | Deployed Storage rules must protect objects independently | A download URL, filename prefix, or client-only MIME/size check as access control |
| Browser/Next → enterprise or preview provider | Explicitly configured destinations, least-privilege credentials, validated requests | Embedded original credentials, caller-controlled destinations, or a third party being implicitly safe for internal links |

**Configuration repair:** the baseline Web initializer embedded the original project while Admin used separate environment values. Current [Web initialization](../src/app/utils/init-firebase.ts) is environment-only, requires the exact demo project in emulator mode and rejects a demo project in live mode. [Admin initialization](../src/app/lib/firebase-admin.ts) is server-only, rejects mixed live/emulator settings and uses operator-owned credentials/ADC only in live mode. [setup](../scripts/local-env.mjs) refuses non-demo configuration, mismatched client/server endpoints and enabled integrations. These checks prevent the intended default sandbox from quietly falling back to the original operator's services; they are not a public-hosting security policy.

**SDK repair:** the raw-token endpoint now returns constant `410` without reading a config document, and scheduler transports use Admin SDK references. The [root adapter](../functions/src/scheduling/adminStores.ts) translates the worker's empty-path sentinel into **`ref('/')`**, because the real RTDB SDK rejects `ref('')`. An offline fake originally missed that distinction. A filename under `api` or `functions` still does not by itself prove correct authorization or transport behavior.

**Request-gate repair:** the misplaced baseline `src/app/middleware.ts` has been removed. Next 16 discovers [src/proxy.ts](../src/proxy.ts), beside `app`. It unseals the encrypted cookie and checks login/UID/expiry locally, without a recursive API fetch. It does **not** reread live invitations; API paths authorize themselves. [AuthGuard](../src/app/components/AuthGuard.tsx) and [ProtectedRoute](../src/app/components/ProtectedRoute.tsx) are UX, not replacements for API/rules authorization. The separate [debug-session page](../src/app/debug-session/page.tsx) is now retired, and the proxy explicitly returns HTTP 404 for it.

## Authentication, identity, and authorization

### The two identities

There are two important identifiers:

1. **Firebase Auth UID:** issued by Firebase, visible to database rules as the authenticated principal.
2. **Application invited-user key:** the key under RTDB `invitedUsers`. Boards, membership, author fields, sessions and presence generally use this key. The **current server**, not the browser, resolves the verified email and binds that record to the Firebase UID.

They are not interchangeable. Baseline post/comment rules compared UID with the invited-user key and could reject legitimate updates. Current rules use the server-issued **`nexusUserId`** claim for domain ownership. The UID remains the Auth principal and invitation binding. The repair did not rewrite all historical records to use UID or relax all writes to “authenticated.”

### Current repair login sequence

```mermaid
sequenceDiagram
    participant U as Browser login page
    participant A as Firebase Auth
    participant S as Next session API
    participant R as RTDB invitedUsers
    participant I as Iron Session cookie
    U->>A: Real emulator password sign-in or live Google sign-in
    A-->>U: Firebase user and ID token
    U->>S: POST /api/session with idToken and exact Origin
    S->>S: Check APP_ORIGIN; ignore client userData and roles
    S->>A: Admin verifyIdToken with revocation check
    A-->>S: UID and verified email
    S->>R: Query exactly one active invitation by lowercase email
    S->>R: Transactionally bind UID and server join bookkeeping
    R-->>S: Committed authoritative invitation
    S->>A: Set nexusUserId, nexusRole, nexusAccess, nexusEnabled
    S->>I: Save encrypted HttpOnly session, 24-hour expiry
    S-->>U: Authoritative identity and Set-Cookie
    U->>A: Force ID-token refresh
    A-->>U: Token with trusted claims
    U->>U: Clear application caches and navigate to /home
    Note over U,R: Business providers wait for refreshed claims; no pre-session directory scan
```

Evidence: [login UI](../src/app/(auth)/login/page.tsx), [AuthContext.loginWithGoogle](../src/app/context/AuthContext.tsx), [POST /api/session](../src/app/api/session/route.ts).

**Why this differs from baseline:** token verification alone proved identity while the old endpoint copied caller-supplied application ID/role/access. Login also scanned invitations before trusted membership claims existed. [session-identity.ts](../src/app/lib/session-identity.ts) now queries one invitation, checks `Invited`/`Joined`, recognized role, `Forum`/`Trainee`, enablement and any existing UID binding, then performs the binding in an RTDB transaction. Missing/duplicate/inactive records fail closed. Invitations must store the canonical lowercase email for the equality query. The reducer treats an initially uncached RTDB `null` as a safe no-op proposal so the server CAS can retry; it does not resurrect a deleted invitation.

`POST /api/session/update` is now a **trusted refresh**, not a role-edit endpoint. Client events/directory changes can request refresh but do not supply authority. [getSession](../src/app/lib/get-session.ts) rechecks the live invitation and Firebase account; [api-guard](../src/app/lib/api-guard.ts) additionally re-reads live invitation role/access before privileged integration actions. Admin SDK calls bypass database rules, so this server authorization is necessary even with correct rules.

### Cookie semantics and refresh

- [session-config](../src/app/lib/session-config.ts) uses `user-session`, `HttpOnly`, `SameSite=Lax`, path `/`, with **24-hour TTL and `maxAge`**; initial logical `expiresAt` is also login + **24 hours**. Trusted refresh preserves that deadline rather than extending it. The baseline seven-day payload mismatch is repaired.
- `Secure` is enabled for live production. The explicitly isolated emulator production-build mode permits loopback HTTP; that exception is not a configuration to deploy publicly. Setup generates a random session secret; missing/short/placeholder secrets fail closed.
- Iron Session stores the session **inside the encrypted cookie**, not in a server session database. The server reads/unseals it on requests. No Redis session store is present.
- [getSession](../src/app/lib/get-session.ts) returns an unauthenticated object on expiry, failed live revalidation or error. [GET /api/session](../src/app/api/session/route.ts) returns 401 then; valid responses include current authoritative fields and `expiresAt`.
- [GlobalProviders](../src/app/_providers/GlobalProviders.tsx) initializes permissions synchronously from the server-derived session **before awaiting directory data**, then starts presence. It has no missing-role ADMIN fallback. A directory role difference requests a server refresh; custom events are refresh hints, not authority.
- [SessionClientProvider](../src/app/_providers/SessionClientProvider.tsx) debounces/guards refreshes and avoids initial client fetching when a server check is available. [AuthContext](../src/app/context/AuthContext.tsx) separately refreshes its own reactive user state. These are multiple representations of the same identity, not independent authorities.
- Both emulator email/password and live Google login use the same complete application exchange. [AuthContext](../src/app/context/AuthContext.tsx) forces token refresh before business providers and checks client identity/claims against the session on reload.
- Mutating session and integration routes compare the `Origin` header exactly with configured **`APP_ORIGIN`** and reject `Sec-Fetch-Site: cross-site`. The code falls back to `request.nextUrl.origin` if unset, but the supported setup explicitly configures the external origin: Next's normalized internal request origin caused a real local mismatch. No absent-Origin, Referer or forwarded-header bypass is supplied.

### Authorization as implemented

[permissions-matrix](../src/app/config/permissions-matrix.ts) describes seven canonical role levels: `ADMIN`, three team-lead roles, and three ordinary roles. `General Agents` is normalized as an admin alias in several places. The directory UI and some other helpers still distinguish that spelling, so the system has more labels than the presentation's simple seven-row table suggests.

[RBAC store](../src/app/stores/rbac-store.ts) computes permission booleans; [usePermissions](../src/app/hooks/usePermissions.ts), [PermissionGate](../src/app/components/PermissionGate.tsx), [ProtectedRoute](../src/app/components/ProtectedRoute.tsx) and component checks shape the UI. The baseline missing-role admin default and timeout-to-access behavior are removed. Missing/unknown roles fail closed, and a slow permission load remains loading rather than granting access. These controls are still UX, not trusted enforcement.

**Baseline → current Firebase enforcement:**

| Area | Baseline finding | Current repair and residual boundary |
| --- | --- | --- |
| RTDB identity/configuration | Authenticated clients could rewrite invitations; broad catch-all grants | [Rules](../database.rules.json) require trusted invited claims, self-safe profile/presence leaves or live ADMIN writes; unknown roots deny. RTDB privileged writes recheck the live invitation. |
| Boards and mirrors | Broad authenticated board/team-task access | [Firestore rules](../firestore.rules) check board member/immutable creator/ADMIN; linked team tasks cannot bypass board access; creator/parent fields are protected. Team directory remains broadly visible to invitees. |
| Forums | UID/app-key mismatch and client-filtered privacy | Ownership uses `nexusUserId`, moderation uses claims, engagement changes are constrained. **Private/draft/pending/scheduled payloads remain invited-readable**; UI privacy is not a read ACL. |
| Analytics/configuration | Reader/rules mismatch for tools and reports | Explicit invited-read, ADMIN-write blocks exist for supported tools/monthly documents and configuration. Shared all-user aggregates are still not per-person private projections. |
| Storage | No baseline rules file | [Storage rules](../storage.rules) are wired in firebase.json, constrain paths/types/sizes/ownership and require **`resource == null`** on create to prevent overwrite bypass. Flat paths and token-bearing URLs still do not provide private board/audience downloads. |
| Scheduler metadata | Broad client writes and unsafe browser workers | RTDB `_scheduler`, `processing`, `processingStarted`, `processingError` are rejected in surviving client queue writes; durable `_scheduling_receipts` has no client grant. Both browser publishers are no-ops. This is not a blanket prohibition on all author/manual publication operations. |

See [DATABASE-SECURITY](./DATABASE-SECURITY.md) for supported query shapes, resolved compatibility defects and remaining per-field/privacy/revocation gaps. This is not a complete implementation of every client role-matrix distinction.

The [Firebase rules documentation](https://firebase.google.com/docs/firestore/security/rules-structure) is important here: rules are not query-result filters, and Admin/server access uses a different privileged boundary.

### Logout and revocation

[AuthContext logout](../src/app/context/AuthContext.tsx) requires successful same-origin cookie deletion, stops directory/presence tracking, resets RBAC, signs out Firebase, clears custom IndexedDB plus selected application localStorage and sessionStorage, then navigates to login. Sign-in also clears application caches. Firestore now uses memory cache by default, not persistent disk caching. Custom IndexedDB and multiple persisted stores still exist; this is not proof that every historical cache, other tab or already-downloaded payload is erased. `HttpOnly` prevents direct script reads of the cookie, **not XSS from acting as the user or reading returned data**.

Server session checks synchronize changed claims or clear Nexus claims when the invitation/account becomes invalid. That is stronger than trusting a stale cookie, but it is **not a complete invitation-edit revocation lifecycle**. Direct invitation edits do not automatically update Auth claims; a client that never reaches a revalidation path can keep refreshing stale saved claims. Firestore/Storage cannot consult RTDB, already issued tokens/data can outlive a change, and logout is not global refresh-token revocation. RTDB live-admin branches and current board membership checks have narrower live guarantees; do not generalize them to every service.

## Data model and exact persistence paths

**Version label:** this catalog preserves the inherited `d7e1518` data design (arrays, nested maps and mirrors largely remain), with repair-specific path/authority changes called out. It is not a historical permission policy: current access is described above and in DATABASE-SECURITY. Braces are placeholders, never real record IDs. Fields are illustrative, not complete executable validation schemas.

### Firestore

| Path | Shape / relationships | Read/write owner in code |
| --- | --- | --- |
| `boards/{boardId}` | `name`, description, `members[]`, `createdBy`, settings, evaluation configs, timestamps, optional `archivedAt` | [boardService](../src/app/boards/_services/boardService.ts), [board types](../src/app/boards/_types/board.types.ts) |
| `boards/{boardId}/lists/{listId}` | `boardId`, name, integer position, color, archived flag | Same service; list ordering queries filter `archived == false` |
| `boards/{boardId}/tasks/{taskId}` | `listId`, title/description, assignees, priority, **separate** status and position, links/previews/attachments, completion and status/assignment history arrays, due/created/updated timestamps | [boardService](../src/app/boards/_services/boardService.ts) |
| `boards/{boardId}/tasks/{taskId}/comments/{commentId}` | Content HTML, author metadata, mentions, optional reply target, attachments, edit metadata | [TaskCommentSection](../src/app/boards/[id]/_components/TaskCommentSection.tsx), board service |
| `teams/{teamId}` | `teamName`, `teamDescription`, `teamRepresentative`, `teamMembers[]` app-user keys, active/position metadata, `boardId`, `boards[]`, optional evaluation config | [team-service](../src/app/Teams/_services/team-service.ts), [team types](../src/app/Teams/_types/team.types.ts) |
| `teamStats/{generatedId}` | `teamId` foreign key, member counts and production aggregates; initially mostly zero | Team service; queried by `teamId`, not keyed deterministically by team ID |
| `teams/{teamId}/evaluations/{evalId}` | Config plus `recentCycles[]`, totals, average fields | Team service / [TeamEvalContext](../src/app/Teams/_context/TeamEvalContext.tsx); the run method generates mock data and that provider is not mounted by the inspected layouts |
| `team-tasks/{taskId}` | `teamId`, optional `boardId`, `boardTaskId`, `listId`; task fields and completion/history arrays | [team-task-service](../src/app/Teams/_services/team-task-service.ts); duplicates selected board-task data |
| `team-tasks/{taskId}/comments/{commentId}` | Team comment content, author, mentions/reply metadata | Team task service; distinct from board comments |
| `team-task-comments/{commentId}` | Legacy baseline collection; **current client access denied** | No current writer found in the inspected task service |
| `forumshift/{categoryId}` | Category metadata, access/permission arrays, stats, **embedded `forums` map keyed by forum ID** | [categories management](../src/app/forumshift1/_services/categoriesManagementService.ts), [forums management](../src/app/forumshift1/_services/forumsManagementService.ts) |
| `postshift/{postId}` | Category/forum IDs, author, title/description/content, status, scheduling timestamp, privacy, moderation, likes/views maps and counts | [new composer](../src/app/forumshift1/_components/Posts/postModal.tsx), [PostService](../src/app/forumshift1/_services/postService.ts) |
| `comments/{commentId}` | `postId`, optional `parentCommentId`, author, content, likes, mentions; **top-level collection**, not post subcollection | [CommentService](../src/app/forumshift1/_services/commentService.ts) |
| `Evals/{evalType}` | Nested maps: `category → provider/tool → {id, name, questionId?, recentEvalCycles[], features?}`; feature histories use `evalData[]` | [Evals data module](../src/app/Evals/_data/index.ts), [SettingsModal](../src/app/Evals/_components/SettingsModal.tsx) |
| `tools/fusion-360` | Tool metadata, available evaluation cycles, feature/subfeature hierarchy | [Data Progression queries](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts); fixed tool key, not generic per-user progress |
| `data-progression-featurewise/{docId}` | Tool/cycle/feature/category, total data points, resolution/OS/context distributions | Same query module; `cycle_id` filtering and client aggregation |
| `data-progression-subfeaturewise/{docId}` | Tool/cycle/feature/subfeature/category, total count, the same distribution dimensions | Same queries; [two upload helpers](../src/app/components/uploadtools.tsx) contain bundled-data batch writers but no route caller was found |
| `Monthly_Data/Monthly_User_Performance` | A document mapping email keys to metric maps | [AdminReport](../src/app/report/AdminReport.tsx), [home](../src/app/home/page.tsx); every viewer fetches the document before selecting a user |
| `Monthly_Data/Highest_value_Parameters` | Per-metric arrays used for comparisons/distributions | [InHouseUserReport](../src/app/report/InHouseUserReport.tsx), [SelectedUser](../src/app/report/SelectedUser.tsx) |
| `work_sessions/{date}_{sha256LowercaseEmail}` | Validated email/date, recording times/hours/counts, import timestamp | Current opt-in Admin [CSV importer](../src/app/api/import-metabase/route.ts); baseline used substituted-email IDs, so historical data needs explicit deduplication/migration. No Attendance/report consumer found. |
| `zoho-config/zoho-config` | Historical token-document shape, **not used by repaired integrations** | [Raw-token route](../src/app/api/get-zoho-token/route.ts) is retired; unknown client paths deny. No live token-document deletion or migration was run. |

**Important distinction:** a rules block for `forumshift/{category}/forums/{forum}` does not mean the application writes that subcollection. The inspected management services store forums as fields **inside the category document**.

```mermaid
flowchart TD
    Users[RTDB invitedUsers - app user keys]
    Board[Firestore boards]
    Lists[boards / lists]
    Tasks[boards / tasks]
    BC[task / comments]
    Team[Firestore teams]
    TT[Firestore team-tasks]
    TC[team-task / comments]
    Eval[Evals - nested category and provider maps]
    Users -. referenced by members and author IDs .-> Board
    Users -. referenced by representative and member IDs .-> Team
    Board --> Lists
    Board --> Tasks
    Tasks --> BC
    Tasks -. listId field .-> Lists
    Team -. boardId field .-> Board
    Team -. teamId field on task .-> TT
    TT --> TC
    TT -. selected fields and completion .-> Tasks
    Tasks -. selected fields and completion .-> TT
    Team -. evalConfigs .-> Eval
    Board -. evalConfigs .-> Eval
```

### Realtime Database

| Path | Purpose and notable fields | Evidence |
| --- | --- | --- |
| `invitedUsers/{appUserKey}` | Email/profile, role `type`, `access`, status, enable/disable flags, server-bound `firebaseUid`, project/membership arrays, older online fields | [Users controller](../src/app/Users/page.tsx), [session identity](../src/app/lib/session-identity.ts), [global store](../src/app/stores/user-data-store.ts) |
| `presence/{appUserKey}` | `state`, client timestamp, device ID, browser, last activity; one record per user, not per connection | Global store uses `.info/connected`, `onDisconnect`, and a 60-second heartbeat |
| `categories/{categoryKey}` | Older forum catalog: `CatID`, name, nested `forums` with `SubID`/title/description | [ForumContext](../src/app/context/ForumContext.tsx) |
| `post/{categoryId}/{forumId}/{postId}` | Older forum posts; `userID`, title/description, priority, dates, attachment, views, likes | [legacy composer](../src/app/forums/Components/postModal.tsx) |
| `post/.../{postId}/replies/{replyId}` | Older threaded/comment records, reply metadata and likes | [legacy post page](../src/app/forums/[category]/[forumId]/[PostId]/page.tsx) |
| `scheduled_posts/{categoryId}/{forumId}/{postId}` | Legacy queue with zoned ISO time, status/unique ID; Admin-owned `_scheduler` lease/retry/fingerprint and compatibility processing fields | Legacy composer and [trusted RTDB worker](../functions/src/scheduling/rtdb.ts); browser checker disabled |
| `_scheduling_receipts/{categoryId}/{forumId}/{identityHash}` | **Repair addition:** durable destination/payload-hash/source/time receipt; retained after publication/deletion | RTDB worker only, no client rules grant; replay protection is not a purgeable UI cache |
| `notifications/{emailWithDotsReplaced}/{notificationId}` | Mention/report notifications, board join requests/acceptances, deletion requests | [Header](../src/app/components/Header/Header.tsx), legacy post page, [BoardHeader](../src/app/boards/[id]/_components/BoardHeader.tsx) |
| `reports/{reportId}` | Reports of older forum posts/comments; separate from the analytics `/report` screen | Legacy post page |
| `boardDeletionRequests/{requestId}` | Requested board deletion with requester/board metadata | BoardHeader; linked admin review route is absent from the baseline route tree |
| `ClockTracker/{appUserKey}/{YYYY-MM-DD}/sessions/{sessionId}` | Home reads an existing session using `clockIn`/`clockOut`; ongoing marker is a zero-time string | [Home clock code](../src/app/home/page.tsx); no working attendance CRUD workflow found |
| `linkPreviews/{urlKey}` | Shared preview metadata and Storage URLs; source applies a 24-hour freshness check | [linkPreviewService](../src/app/boards/_services/linkPreviewService.ts) |

The preview key is a truncated, stripped Base64-derived URL string, **not a collision-resistant hash**. Presence is separate from legacy `invitedUsers.isOnline` fields. RTDB here is a durable application database, not just a “pub/sub bus.”

### Cloud Storage

| Object prefix | Writer / use |
| --- | --- |
| `uploads/{timestamp}_{filename}` | Legacy forum attachment composer |
| `posts/{timestamp}_{filename}` | Active newer-forum composer |
| `posts/{postId}/{timestamp}_{filename}` | Alternate `PostService.createPost` attachment path |
| `Board Management/attachments/{timestamp}_{filename}` | Board file uploads |
| `Board Management/link-previews/{taskId}/{urlKey}/...` | Copied preview screenshot/logo/image; some creation paths use `temp-task` before the final task ID exists |

Database records store returned download URLs. Uploads happen separately from document writes; no cross-Storage/database transaction exists in these workflows. Client validation is useful feedback, not proof of server-enforced upload restrictions. Original names and preview URLs can be sensitive even when file bytes are harmless.

### Indexes and schema governance

[firestore.indexes.json](../firestore.indexes.json) includes composite definitions for member-board queries, teams, list/task ordering, distribution filtering, forum status/moderation, comments, and team tasks. It is a deployment input, not evidence those indexes exist remotely. Some query combinations in code are not mirrored exactly by the definitions; there is also a task index definition repeating `createdAt` with opposite orderings. An emulator/deployment validation pass is needed before treating this as a complete usable index contract.

There is no central executable schema validator or migration framework in the starting inventory. Several modules use `any`, different timestamp representations, duplicated interfaces, and casts of database contents. [timestampUtils](../src/app/boards/_utils/timestampUtils.ts) compensates for Date/Timestamp/string forms in boards, but that normalization is not universal.

## Feature workflows

### Boards and task work

Read [boards/page](../src/app/boards/page.tsx) → [useBoards](../src/app/boards/_hooks/useBoards.ts) / [useSingleBoard](../src/app/boards/_hooks/useSingleBoard.ts) → [stores](../src/app/boards/_stores/single-board-store.ts) → [boardService](../src/app/boards/_services/boardService.ts).

1. `/boards` is the dashboard. The canonical detail is `/boards?boardId=...` (also accepts `board_id`), and `taskId`/`task_id` opens a task modal. Baseline lacked a path-detail page; the new [boards/[id]/page.tsx](../src/app/boards/[id]/page.tsx) redirects copied links to that canonical view without a duplicate provider tree.
2. The list store fetches/subscribes to boards whose `members` contains the application user key. The selected-board screen also checks membership in the browser. Neither check substitutes for rules.
3. Board creation writes the board first, then a batch creates **four default lists** and a welcome task. Partial creation is possible if the second step fails.
4. Selected-board loading reads metadata/lists from custom IndexedDB, fetches them when absent, then attaches a board listener, list listener, and task listeners per list. Role-derived task filters are passed into browser SDK queries.
5. Task creation validates basic required fields; enhanced creation uploads files and fetches previews before adding the task. Assignments/history, status, and completion arrays live on the task document.
6. List drag/move changes `listId`/integer `position`; the service's move operation does **not** make a task complete just because its destination list is named “Done.” Status and per-assignee completion are separate fields.
7. Completion records one entry per assigned user; when all assignees are represented, it sets `isFullyCompleted`, `status = done`, completion timestamps, and duration metrics. Baseline read-modify-write updates are not transactional.
8. Comments are a task subcollection with author fields constrained by rules. [TaskCommentSection](../src/app/boards/[id]/_components/TaskCommentSection.tsx) now sanitizes stored HTML with DOMPurify's HTML profile; the browser suite includes an injected-event/script regression. This targeted repair is not an audit of every inherited renderer.
9. Analytics reads tasks/lists in the browser, computes counts/trends/member activity, and can also display configured Evals data. There is no server aggregation job producing board analytics.

```mermaid
sequenceDiagram
    participant UI as Board UI
    participant Local as Zustand / Query / IndexedDB
    participant F as Firestore
    participant Mirror as Linked team-task document
    UI->>Local: Pending or optimistic local update
    UI->>F: SDK write to board task
    F-->>Local: Snapshot of authoritative persisted fields
    Local-->>UI: Render refreshed task state
    UI->>Mirror: Selected operations attempt mirror write
    Note over F,Mirror: Separate writes; failure can leave divergent records
    alt Primary write rejected
        UI->>Local: Error handling or rollback, depending on action
    end
```

Do not read comments such as “server-side filtering” as a custom trusted backend. They refer to Firestore executing a query constructed by untrusted client code.

The split-write behavior predates the repaired rules. Current authorization comes from actual `boardAccess`/creator/membership checks in [firestore.rules](../firestore.rules), not a service comment naming an older `isBoardMember()` helper. Rules protection does not make board creation and its later child batch one transaction.

### Teams, allocation, and mirrored tasks

The current primary route is [Teams/page](../src/app/Teams/page.tsx), which uses [Users/TeamsSection](../src/app/Users/TeamsSection.tsx) for the listing and [TeamDetailView](../src/app/Teams/_components/TeamDetailView.tsx) for `Teams_id` / `Task_id` query selections. There is also an older path-based [team detail](../src/app/Teams/[teamId]/page.tsx). [TeamsAllocation](../src/app/Teams/TeamsAllocation/page.tsx) opens the allocation dashboard.

- Creating a team batches the team and initial stats, **then** creates a board and links it back. Board/evaluation setup errors are logged as non-fatal, so a team can exist without a complete linked setup.
- Team membership is duplicated into its board. `syncBoardMembers`, `updateTeam`, add/remove member operations, and UI store refreshes try to maintain that relationship.
- Creating a team task resolves the linked board and first active list, tries to create a board task, then creates `team-tasks`. The records are joined by `boardTaskId`.
- Editable fields and completions are mirrored in both directions by explicit client service calls. Status spelling differs (`in_progress` versus `in-progress`). Board lookup of a matching team task takes the first match; a unique relationship is not enforced by a database constraint.
- Comments are not unified: board comments and team-task comments are separate subcollections.
- [useAllTeamTasks](../src/app/Teams/_hooks/useTeamTasks.ts) still requests all team tasks and screens filter/group locally. Current rules allow that broad query only for ADMIN; ordinary queries need authorized `teamId` scope. Some mirror lookups constrained only by `boardTaskId` can now be denied. Neither narrower rules nor a displayed page size repairs the underlying mirror workflow.
- [TeamAnalytics](../src/app/Teams/_components/TeamAnalytics.tsx) computes task-derived views. Separately, `TeamService.runTeamEvaluation` is explicitly a random mock generator; its context/component pathway is not mounted by the inspected route layouts. Do not present it as an evaluation engine.

```mermaid
sequenceDiagram
    participant UI as Team UI and browser services
    participant Team as Firestore team and stats
    participant Board as Firestore board and children
    participant Task as Firestore team-tasks
    UI->>Team: Batch create team and initial stats
    Team-->>UI: Commit confirmed
    UI->>Board: Create board, then lists and welcome task
    alt Board setup succeeds
        UI->>Team: Store boardId and boards references
    else Board setup fails
        Note over UI,Team: Error logged; team remains created
    end
    Note over UI,Task: Later team-task creation
    UI->>Team: Resolve linked board
    UI->>Board: Resolve first active list and create board task
    UI->>Task: Create team task, including boardTaskId if available
    Note over Board,Task: No transaction spans all these steps
```

### Forums: two systems, not two skins on one store

```mermaid
flowchart LR
    OldUI[/forums pages/]
    OldCatalog[RTDB categories]
    OldPosts[RTDB post and replies]
    Queue[RTDB scheduled_posts]
    Fn[Trusted Admin worker]
    NewUI[/forumshift1 pages/]
    NewCatalog[Firestore forumshift embedded forums]
    NewPosts[Firestore postshift]
    NewComments[Firestore comments]
    OldUI --> OldCatalog
    OldUI --> OldPosts
    OldUI --> Queue
    Fn -->|claim and fenced publication| Queue
    Fn -->|atomic destination and receipt| OldPosts
    NewUI --> NewCatalog
    NewUI --> NewPosts
    NewUI --> NewComments
    Fn -->|native Timestamp document transaction| NewPosts
    Runner[Local supervisor minute tick] --> Fn
    Disabled[Both browser checkers are no-ops]
```

**Legacy `/forums`:** context fetches categories and counts; pages read/cache the RTDB post tree, decrypt the reversible encoding, and listen for new/removal events. Post detail supports replies, mentions, likes, views, reports, and notifications. Search and sort run on fetched data. The list page's async loader returns a listener cleanup function, but the calling effect does not return/await that cleanup, a source-level subscription-lifetime risk.

**New `/forumshift1`:** smaller components, services, React Query hooks, and Zustand UI stores. The landing route also accepts `category_id`, `forum_id`, and `post_id` query parameters, in addition to the nested routes. Categories and forums are read from `forumshift` documents; queries filter `postshift` by location/status. Hooks then apply privacy/moderation checks in memory. Post detail and comment cards use DOMPurify. [ModerationService](../src/app/forumshift1/_services/moderationService.ts) handles approval/rejection, pin/lock operations live in PostService, and bulk handlers return success/failure summaries.

The [post detail controller](../src/app/forumshift1/[categoryId]/[forumId]/[postId]/PostDetailView.tsx) verifies category/forum location but does not repeat the list hook's private-post access check. Read rules must enforce that policy before download; adding another client check is useful UX, not a confidentiality fix. [CommentsSection](../src/app/forumshift1/_components/Comments/CommentsSection.tsx) fetches/refetches comments explicitly, so the new module is not uniformly realtime simply because the post-list hook uses snapshots.

**Baseline creation defect, repaired for new writes:** the active composer selectively encoded text while `PostService.createPost`/CommentService recursively transformed whole records, damaging author/query fields and Timestamp/FieldValue objects. Current [encryption.ts](../src/app/utils/encryption.ts) retains compatibility export names but `encryptText`/`encryptObject` return their inputs unchanged. Both creation paths now preserve canonical fields and native SDK values. The decoder handles historical `FB_` strings and recurses only through plain maps/arrays, preserving Timestamp/Date/File/SDK prototypes.

**Historical encoding is not confidentiality:** `FB_` was reversible URI/Base64 obfuscation without a secret, not end-to-end encryption. Backward decoding does not migrate stored query fields or reconstruct malformed timestamp maps. Historical encoded Firestore statuses can remain invisible to plaintext queries; those records need a separately authorized migration. No original database was migrated. Some caller/worker comments still describe the old encoder; current helper behavior, not those comments, is authoritative.

#### Current scheduling repair and its limits

Baseline browser tabs competed with a Web/Admin-mismatched Functions worker, publication and deletion were not atomic, and Firestore schedules had no automatic worker. **Those are historical findings, not the current automatic path.**

- Both [legacy](../src/app/forums/Components/ScheduledPostsChecker.tsx) and [new-layout](../src/app/forumshift1/_components/Posts/ScheduledPostsChecker.tsx) browser checkers now return null.
- The trusted [RTDB worker](../functions/src/scheduling/rtdb.ts) claims with a two-minute lease/token/fingerprint, then uses a fenced root CAS to commit destination + durable receipt + source removal together. Failure retains work with backoff; cleanup only recovers expired leases. The native adapter uses `ref('/')`, not the invalid empty string.
- The [Firestore worker](../functions/src/scheduling/firestore.ts) pages plaintext scheduled documents and rechecks native Timestamp/status inside each transaction, publishing the same document ID without resetting other fields. Current writers preserve this schema; historical encoded/malformed documents still need migration.
- [Local supervision](../scripts/local.mjs) invokes the built worker once per minute, independently of tabs. Cloud schedules require separate deployment. Emulator Suite itself supplies no cron clock.

These are replay-safe database effects under the documented protocol, **not** an exactly-once external delivery or one-minute latency promise. RTDB root contention/full scans, unbounded receipt retention, manual author/moderator writes, malformed legacy data and missing ticks remain relevant. The worker does not revalidate current author membership or approve moderation. Read [SCHEDULING](./SCHEDULING.md) for failure/race semantics and [VERIFICATION](./VERIFICATION.md) for real transport evidence versus pending tests.

### User management, presence, and notifications

[Users/page](../src/app/Users/page.tsx) is an invitation-directory controller, not a complete HR identity backend. It reads the directory, writes invitation records under live-admin rules, requests `/api/sendEmail`, changes roles and imports/exports CSV/JSON. Bulk invite still repeatedly checks the directory rather than enforcing global uniqueness transactionally. **Repair:** email responses are now checked; UI distinguishes “invitation saved” from “email accepted” and reports disabled/failed sending. There is still no durable delivery outbox or atomic invitation-plus-email operation.

```mermaid
sequenceDiagram
    participant UI as Users UI
    participant R as RTDB invitedUsers
    participant API as Next sendEmail handler
    participant Mail as SMTP provider
    UI->>R: Read directory and check duplicate email
    UI->>R: Write invitation with selected type and access
    UI->>API: POST recipient and invitation parameters
    API->>API: Live ADMIN and exact Origin; explicit EMAIL_ENABLED
    alt Configured and enabled
        API->>Mail: Bounded SMTP send
        Mail-->>API: Acceptance or failure
    else Disabled
        API-->>UI: Explicit 503, no provider call
    end
    API-->>UI: Minimal HTTP result
    Note over UI,API: UI checks response.ok and reports saved versus sent separately
    Note over R,Mail: No atomic invitation-plus-delivery guarantee or outbox
```

No current Users/Teams caller of the Zoho employee-creation endpoints was found by static import/call search. Their existence does not prove automatic HR synchronization. Likewise, removing an invitation does not cascade through board/team membership or delete an Auth account.

Presence writes one `presence/{user}` object and subscribes to the whole presence root. A second tab/device can overwrite the first; an `onDisconnect` from one connection can mark the user offline while another remains active. The timestamp in the disconnect payload is computed when it is registered, not necessarily at disconnect time.

Notifications are RTDB records keyed by transformed email. Board join acceptance updates Firestore membership, sends an RTDB reply notification, then deletes the original request. These steps are separate. “Mark all read” deletes the notification subtree rather than retaining read history. Several notification destinations reference absent routes; see [route pitfalls](./CODEBASE.md#routing-pitfalls-and-non-routes).

### Training

[training/page](../src/app/training/page.tsx) is a **source-authored handbook** with fixed sections, images/videos, a searchable section index, heading anchors, and a table of contents. Selection is a `section` query parameter. The table-of-contents percentage represents scroll/heading position, not persisted trainee completion.

No enrollment table, per-trainee completion writer, course CRUD service, or learning-assignment workflow was found. Permission flags do not implement a CMS. The repaired [YouTube metadata handler](../src/app/api/youtube-metadata/route.ts) is invited-user guarded and opt-in, calling **YouTube oEmbed**, not YouTube Data API. It returns validated title/author/thumbnail or an explicit error, not fabricated successful metadata or the promised duration. A legacy trainee portal bridge helper exists separately, but no current caller was found and its receiving service is outside this repository.

### Evaluations

[EvalContext](../src/app/Evals/_context/EvalContext.tsx) initializes a module singleton, optionally serves custom IndexedDB data, fetches `Evals`, and subscribes to changes. [Evals/_data](../src/app/Evals/_data/index.ts) normalizes cycle IDs, extracts dates from IDs, selects category/provider/feature histories, aggregates comparison data, and tracks some subscriptions. Most charts are calculated in the browser over nested document maps.

[SettingsModal](../src/app/Evals/_components/SettingsModal.tsx) requests Metabase question data, transforms rows/columns into the nested Evals shape, and writes Firestore from the browser. It also edits categories/providers and renames an eval type by creating a new document then deleting the old one. These are whole-map read-modify-write flows, not a transactional import pipeline.

**Route and adapter repair:** the baseline `/analytics/api/metabase` mismatch is fixed; SettingsModal and navigation use `/Evals`. The [Metabase adapter](../src/app/lib/integration-metabase.ts) now requires live Forum ADMIN authorization, exact Origin, explicit enablement and a server question allowlist. It obtains a fresh provider session per POST rather than retaining the baseline process-local token cache. No live provider acceptance is claimed.

The following shows the **current opt-in** sequence, not a claim that the provider import was exercised:

```mermaid
sequenceDiagram
    participant UI as Evals SettingsModal
    participant Next as Next route matching and handler
    participant M as Metabase
    participant F as Firestore Evals
    UI->>Next: POST /Evals/api/metabase with questionId
    Next->>Next: Live ADMIN, exact Origin, opt-in and allowlist checks
    opt Explicitly enabled and configured
        Next->>M: Obtain a request-local provider session
        Next->>M: Query allowlisted saved question
        M-->>Next: Columns and rows
        Next-->>UI: JSON result
        UI->>UI: Transform rows into provider and cycle maps
        UI->>F: Read current eval document, merge, write
        F-->>UI: Snapshot-driven dashboard refresh
    end
    Note over UI,F: Transformation and write happen in browser; no import job transaction
```

Do not interpret these dashboards as an automated model execution platform. They visualize/import cycle results. The eval-type overview also generates some trend/recent-activity values with `Math.random()`; those fields are not measured trends.

### Data Progression

The [query module](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts) fetches the fixed tool document and feature/subfeature distribution collections, optionally filtering by `cycle_id`. A [context](../src/app/Data-Progression/_context/DataProgressionContext.tsx) copies data into a persisted Zustand store and aggregates repeated feature IDs across cycles. URL parameters select category, feature, subfeature, and cycle.

This is primarily **dataset coverage/distribution analysis** (resolution, OS, contextual/non-contextual counts), not an employee-learning history. The overview calls contextual proportion a proxy “success rate”; it is not the same metric as evaluation success. Its store cache validity is not keyed by selected cycle, so the early cache-return path needs testing for stale cycle selection.

### Attendance and reports

These are three separate data stories, not one completed pipeline:

1. **Attendance route:** [Attendance/page](../src/app/Attendance/page.tsx) now says the feature is unimplemented instead of showing the baseline cosmetic progress animation. [folderconfi](../src/app/Attendance/folderconfi) remains a proposed HRMS tree, not implemented routes.
2. **Work-session import:** the repaired `/api/import-metabase` is an ADMIN-only explicit opt-in with a server-configured URL, bounded quoted-CSV parser, validation before writes and deterministic date + lowercase-email SHA-256 IDs. Batches remain separate commits; old substituted-email IDs need a migration decision. No source consumer connecting it to Attendance was found. See [INTEGRATIONS](./INTEGRATIONS.md#metabase-csv-import-separate-opt-in).
3. **Monthly reporting:** [report/page](../src/app/report/page.tsx) switches between admin and individual views using RBAC. Screens fetch `Monthly_Data` documents, derive chart distributions, and export images/CSV/XLSX. Separate PDF helpers exist, but no current route/component import of [generateReport](../src/app/report/generateReport.tsx) or [ReportSection](../src/app/report/ReportSection.tsx) was found.

The individual report still obtains its email from `sessionStorage.userEmail`, while newer login/session code relies on the server session. Monthly aggregates have readers but no production aggregation writer found in this repository. Report labels also require care: min/max-based low/mid/high tiers are not population quantiles, and “top 10%” in the individual view means at least 90% of the maximum score, not a computed percentile rank.

## Cache and state layers

There is **no Redis dependency or implementation in the reviewed runtime source**. Caching is real, but it is heterogeneous:

| Layer | Scope / behavior | Actual settings and caveats |
| --- | --- | --- |
| Firestore SDK cache | **Current default: memory**, no persistent disk cache enabled | [Initializer](../src/app/utils/init-firebase.ts) uses `getFirestore`; the compatibility persistence helper returns false. Baseline configured 100 MiB multi-tab persistent cache; that is historical, not the current default. |
| Custom `firebase-cache` / `cacheStore` IndexedDB | Application data copies keyed by strings | [cacheManager](../src/app/utils/cacheManager.ts): default 10-minute TTL, optional overrides, delete-on-expiry, prefix/whole-cache invalidation. No principal/project namespace is built into its generic API. |
| Boards Zustand stores | In-memory board lists, selected-board data, cross-board tasks, listeners and readiness flags | [boards-store](../src/app/boards/_stores/boards-store.ts), [single-board-store](../src/app/boards/_stores/single-board-store.ts), [tasksStore](../src/app/boards/_stores/tasksStore.ts). They own remote data too, not just UI state. |
| Boards React Query | Mutations and some queries; nested provider scopes | Main [BoardsClientProvider](../src/app/boards/_components/BoardsClientProvider.tsx): 5-minute stale / 30-minute GC defaults. Explicit board/list/task queries use `Infinity` stale time. The separate analytics [SingleBoardProvider](../src/app/boards/_providers/SingleBoardProvider.tsx) uses [query-client](../src/app/boards/_utils/query-client.ts) with 30-second / 20-minute defaults. |
| New-forum React Query | Snapshot callbacks write query data; hooks also perform initial get requests | Explicit category/forum/post queries use `Infinity` stale time; provider default is one minute. Every hook's effect owns a listener; Query deduplication is not automatically a global subscription registry. |
| Evals singleton + context + custom IndexedDB | Shared evaluation data and selection, with manual refresh | All-Evals and derived-stat subscription paths can overlap; no blanket two-minute React Query cache exists here. |
| Data Progression Query + context + persisted Zustand + custom IndexedDB | Data fetched, copied, grouped, and locally persisted in several representations | 5-minute stale / 10-minute Query GC; application cache adds its own timestamp check. Cycle changes must invalidate/select consistently across layers. |
| User data store | Whole RTDB directory, transformed profile map, whole presence map | Custom directory cache uses 15 minutes. Zustand `persist` has an empty partialization for this store; that does not erase its separate IndexedDB copy. |
| Persisted localStorage | Selected UI state and some remote data | RBAC persists current user/permissions but not `initialized`; Teams persists teams/userTeams/selectedTeam; Data Progression persists datasets; tasks store persists currentBoards. Logout must account for each separately. |
| Browser sessionStorage | Legacy user identity readers, selected report fields, reply-scroll targets, diagnostics | Not authoritative authentication; some consumers still expect values the newer login no longer writes. |
| RTDB preview cache | Shared across clients | 24-hour freshness check, client-generated key, copied URLs/assets. This is a backend data cache but not Redis. |
| Metabase provider session | **Current: request-local server memory** | Baseline 14-hour process cache retired; repaired adapter authenticates per POST and does not expose/persist the token. This is not Redis or business-data caching. |
| Redux | Legacy auth/thread/modal/theme/language state | Still mounted globally; not the current Firebase session authority. |

### Cache correctness traps visible in source

- Board service fetchers set explicit 20/15/5/2-minute entries, but `getCacheWithFallback` subsequently calls `setCache` again with the default TTL. Some effective lifetimes therefore differ from the fetcher's comment.
- `getFilteredListTasks` keys its custom cache by board/list/user/limit, **not cursor or permission shape**. Repeated pages can reuse the first page, and a cached document cursor may not survive structured cloning as a live SDK object.
- The selected-board store has pagination methods but also opens **unbounded per-list listeners**; a UI “load more” mechanism does not alone bound reads.
- `createCachedQueryFn` refreshes IndexedDB in a timeout; that refresh alone does not publish new data into the Query cache or a Zustand store.
- `getCache` deletes expired entries. Calling it again as a “stale fallback” does not recover the expired entry.
- “Server” fetch paths in boardService use normal `getDoc`/`getDocs`, not explicit server-only SDK calls. Their method names should not be interpreted as proof that every response came over the network.
- An Evals “clear all cache” action clears the shared custom cache, not just Evals keys. Cache invalidation is not consistently domain-scoped.
- The new-forum `published` initial fetch requires `moderation.moderatorApproved == true`, while its live listener accepts all published posts and filters later. Non-moderated posts without that field can therefore be treated differently by the two producers of the same Query cache entry.

These are reasons to test freshness, not a claim that every screen is always stale. The simpler target is one owner for each remote dataset, one listener lifecycle, identity-scoped persistent keys, and an explicit logout/reset policy.

## Failure, concurrency, and consistency

| Operation / failure | Guarantee actually present | Gap / consequence |
| --- | --- | --- |
| Board creation | One board write, then one list/welcome-task batch | Board can survive without its child setup; retry can create another board |
| Team creation | Team + stats batch; subsequent board link and optional eval initialization | No all-or-nothing team/board/config transaction |
| Membership edits | Read array → compute replacement → update; some operations mirror another document | Concurrent editors can overwrite additions/removals; team and board can diverge |
| Per-user completion | Client checks assignment and duplicate completion, then replaces completion/history arrays | Two users finishing concurrently can lose one entry; invariant not protected by a transaction |
| List reordering | Batch of integer positions; moves can be followed by separate reordering | Concurrent moves use stale positions; partial multi-step operations and repeated writes |
| Board/team task synchronization | Explicit best-effort follow-up writes | Not a durable event stream; closed tab or failed second write leaves drift; not every mutation uses the same mirror path |
| New-forum likes/views | Read full map → modify → overwrite map/count, now self-map rules | Lost updates/hot-document growth remain; repaired app-ID claims remove the baseline UID/author mismatch, not the read-modify-write race |
| Legacy forum view counter | Uses an RTDB counter transaction | The separate “has this user viewed?” marker is not the same atomic operation, so do not infer exactly-once unique views |
| Moderation batches | Writes are assembled into a batch | Bulk service adds IDs to `successful` before commit; its catch path may still return them as successful after a failed commit |
| Scheduled publication | **Repair:** RTDB leases + deterministic IDs + fenced root CAS/receipt; Firestore same-document transaction; browser publishers disabled | Root contention, malformed/history migration, manual changes and operational tick availability remain; no cross-store/external exactly-once or bounded-delay guarantee |
| Delete board/task/team | Explicit child cleanup for selected resources | Board enumeration excludes archived lists; task comments and some eval subcollections are not recursively removed; Storage cleanup is best effort |
| Attachments/previews | Separate uploads and document writes, partial-failure catches | Orphan files, stale links, or shared cached assets deleted while another task still references them |
| Invite + email | Directory write followed by guarded opt-in HTTP request; UI checks response | No durable outbox/idempotency; saved invitation and SMTP acceptance remain separate, acceptance is not inbox delivery |
| Metabase imports | Validated deterministic CSV batches; separate browser read-modify-write Evals merges | Partial commits across chunks; no durable import job/coordination; concurrent nested-map edits can overwrite data. Baseline naive CSV parsing is repaired. |
| Listener failure | Many callbacks log errors; some return an empty array | Empty, forbidden, offline, and deleted states can be indistinguishable; old cached content may remain |
| Multi-tab presence | RTDB disconnect support and heartbeat | One user-level record cannot accurately represent multiple live connections |

Firestore batches are useful atomic **write groups**, but they do not make a preceding unguarded read or a subsequent Storage/RTDB/API write atomic. Even [copyListWithTasks](../src/app/boards/_services/boardService.ts) uses a transaction for the list while obtaining the task query outside its transaction read set. A transaction name is not proof of a consistent snapshot of the entire workflow.

Deleting a Firestore document does not automatically delete subcollections ([official data-model guidance](https://firebase.google.com/docs/firestore/data-model)). Cleanup must enumerate children, retain tombstones/job progress, and handle retries. The repository's “complete cleanup” method names should be checked against that requirement.

### Recommended consistency contracts — not implemented guarantees

- Treat one record as canonical for each task; derive board/team projections or update both in a server-authorized transaction where appropriate.
- Use per-user completion documents or transactional updates with revision checks; recompute derived completion state from an authoritative set.
- Use a stable task order key and explicit conflict policy instead of assuming integer positions are conflict-free.
- Preserve the repaired publication fencing/receipts; move RTDB work under a smaller transactional ancestor or dedicated queue before scaling. Do not reintroduce browser publishers or separate publish/delete steps.
- Put email/integration/cleanup work in an idempotent outbox/job flow with visible status and reconciliation.
- Make destructive actions mark a tombstone and schedule bounded recursive cleanup instead of relying on a browser staying open.

## Scaling and cost model

No production traffic, bill, latency, deployment topology, or capacity measurement was available. The following is a **source-derived workload model**, not a benchmark or a current price quote.

### Likely growth pressures

1. **Listener fan-out.** A selected board uses metadata/list listeners plus task listeners for lists; dashboard task aggregation adds per-board listeners. New-forum hooks can attach overlapping listeners. Whole-directory and whole-presence subscriptions broadcast changes to many clients. SDK transport sharing can affect actual billing, so count observed reads rather than equating every hook with a separately billed connection.
2. **Full reads behind small screens.** Cross-board task loading can fetch all assigned tasks then slice locally. Team detail/allocation consumes all team tasks. Evals fetches nested documents containing many cycles. Report screens fetch an all-user aggregate to show one person. Frontend pagination does not reduce those initial reads/payloads.
3. **Growing documents and hot maps.** Evals cycles/features, embedded category forums, task histories, likes, and viewed-by maps grow inside documents. Independent updates contend on the same object; larger snapshots increase transfer and client processing. Move unbounded histories and independently writable children into bounded subcollections/read models before reaching provider limits.
4. **Repeated per-user work.** Browser-computed statistics repeatedly scan datasets. Broad presence listeners reprocess the entire profile/presence map on each callback. Repeated directory scans during bulk invites are avoidable.
5. **Write amplification.** Task/team mirrors, position rewrites, counters/stats, notification fan-out, and cached preview assets create more work than a single user action suggests.
6. **External latency.** Link-preview creation may perform remote metadata/screenshot requests, asset download, upload, and caching on the critical task-creation path. Metabase/Zoho/SMTP have independent failure and quota behavior.

### What drives the bill

| Service | Cost-driving work in this code | Best early lever |
| --- | --- | --- |
| Firestore | Initial query/listener result reads; document changes delivered to active queries; explicit refetches, writes, deletes, stored documents/indexes, transfer | Narrow and paginate queries; remove overlapping ownership; materialize bounded summaries; measure actual read/write counts |
| RTDB | Initial large tree downloads, ongoing update traffic to subscribers, persisted trees | Subscribe to relevant subpaths; avoid whole-directory/presence consumers where unnecessary; retain bounded notifications/queues |
| Storage | Attachment/preview bytes, duplicate copied images, orphan retention and downloads | Private scoped paths, size policy, reference-aware cleanup, retention and upload quotas |
| Next hosting | Dynamic root requests, session checks, integration proxy duration and transfer | Cache safe non-user content; keep auth checks local to trusted code; bound external calls; move long imports to jobs |
| Functions / scheduler | Scheduled wakeups, scans, retries, publication and cleanup writes | Query due jobs instead of scanning the whole queue; bounded workers and idempotent retries |
| External providers | Email volume, metadata requests, HR/query API quotas | Queue work, apply trusted per-user/tenant limits, cache only appropriate public metadata, explicit feature flags |

Firestore bills document operations and some query/index work; RTDB emphasizes bandwidth/storage. See [comparison](https://firebase.google.com/docs/database/rtdb-vs-firestore) and [Firestore billing](https://firebase.google.com/docs/firestore/pricing) for current provider details. No dollar estimate is justified without workload, region, retention, payload sizes, and active-listener measurements.

A useful instrumentation plan records: live listener count per screen, matched/read documents per navigation, reconnect cost, bytes per directory/aggregate snapshot, mutation count per action, preview duration/bytes, import job duration/retries, cache hit **and staleness** rates, and permission-denied/error-to-empty incidents. Source comments asserting “50 ms,” “8x faster,” or “minimal reads” are not measurements from this review.

Redis could eventually help a **server-owned** read model or distributed coordination problem. Adding it in front of Next APIs would not automatically cache the browser's direct Firebase SDK traffic, fix authorization, or reconcile mirrored documents.

## Presentation claims versus source

The [POC presentation](../Nexus_POC_Presentation.md) is product context, not an implementation specification or security attestation.

| Claim / implication | Evidence-based qualification |
| --- | --- |
| Redis sits in front of high-read APIs | No Redis client/dependency/usage found in the inspected runtime. The presentation itself also calls Redis “In Progress.” |
| All server data uses typed React Query hooks | Stores/services, direct component SDK calls, custom Evals context/singleton, RTDB listeners, and legacy Redux coexist. |
| Fine-grained RBAC is enforced at API/database boundaries | Baseline was largely client-side. Current live API guards and claims/rules enforce selected boundaries, not every client matrix permission or confidential forum audience. |
| Board ownership/membership is enforced by Firestore rules | **Now implemented** through invited claims and member/creator/ADMIN checks; linked team-task access is also constrained. Remaining per-field and mirror guarantees are separate. |
| Login route is `/auth/login` | App Router route group `(auth)` is omitted from the URL; the real route is `/login`, with login also rendered at `/`. |
| Session simply expires after 24 hours | **Repair:** cookie TTL/maxAge and initial logical expiry are aligned at 24 hours; trusted refresh retains the original deadline. Firebase token/claim revocation and legacy browser readers still have separate lifecycles. |
| RTDB is a pub/sub layer | It also stores the invitation authority, older posts/replies, notifications, scheduling, presence, and preview metadata. |
| Scheduled posts are reliably published every minute | **Repair:** trusted worker covers both schemas, browser publishers disabled, local minute tick explicit. Replay-safe database effects are not a one-minute SLA or production deployment; historical encoded Firestore data still needs migration. |
| Training is an LMS with trainee progress | Current module is a static handbook; scroll progress is not saved completion/enrollment. |
| Attendance monitoring/reporting is complete | `/Attendance` is a placeholder. Separate clock reads and a work-session importer do not implement the proposed HRMS. |
| Evals/Data Progression track employee growth | Much of the data is tool/provider evaluation cycles and dataset feature distributions, not an employee-learning model. |
| Zoho sync is part of team/user workflows | Endpoint/helper source exists; no current user/team UI call wiring was found. |
| YouTube Data API integration with duration | Opt-in guarded adapter uses YouTube oEmbed and title/author/thumbnail, not Data API or duration; disabled/error responses are explicit. |
| PDF report export is integrated | PDF helper source exists, but no current caller was found; active export menus provide image/CSV/XLSX functionality. |
| Content encryption and DOMPurify prevent XSS | New writes are canonical; historical `FB_` was reversible obfuscation. Sanitization still exists only in selected views, not every HTML path. |
| Offline persistence makes the whole platform offline-capable | Firestore memory cache is now default, but custom IndexedDB/persisted stores remain. Auth, RTDB, uploads, integrations and multi-step operations have separate connectivity requirements. |

## Verification boundaries and platform references

This documentation pass inspected tracked paths, routing conventions, imports, service calls, rules/index definitions, data schemas, and state/persistence code. Static reachability checks were used to distinguish mounted paths from alternate/legacy helpers; they are not tree-shaking proofs and cannot detect every dynamic runtime path.

The baseline inventory is preserved with repair annotations and a [new-file supplement](./CODEBASE.md#current-repair-inventory-supplement). This pass checks portable local targets/headings and fenced documentation structure, excluding the parent-owned VERIFICATION target while it is being created. Mermaid diagrams explain source contracts; they are not runtime traces or a claim of rendered screenshot verification.

Runtime verification is recorded separately from this source explanation: [VERIFICATION](./VERIFICATION.md) lists offline checks, the combined real-emulator suite, production build, and desktop/mobile-emulated browser workflows. Original credentials/live providers, cloud deployment, production load/IAM and all unlisted workflows remain unverified. Initial development chunk timeouts are distinguished from the subsequent compiled-production runs; no blanket production-readiness claim is made.

Official platform references for further reading (not runtime acceptance evidence):

- [Next 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) and [Proxy convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) (current); the removed middleware finding refers to the historical Next 14 tree
- [Firestore rules structure and server-library boundary](https://firebase.google.com/docs/firestore/security/rules-structure)
- [Firestore data model and subcollection deletion](https://firebase.google.com/docs/firestore/data-model)
- [Firestore offline persistence and sensitive-data considerations](https://firebase.google.com/docs/firestore/manage-data/enable-offline)
- [Firestore billing](https://firebase.google.com/docs/firestore/pricing)
- [Firestore versus Realtime Database](https://firebase.google.com/docs/database/rtdb-vs-firestore)

For remediation priorities and alternative designs, continue to [TRADEOFFS](./TRADEOFFS.md). For every tracked path and a practical reading sequence, use [CODEBASE](./CODEBASE.md).

## Caching deep dive and a FastAPI PostgreSQL alternative

**Requested extension, 1 December 2026 (Asia/Calcutta).** This chapter rechecks the **current repaired Nexus source**, not the old presentation or the earlier persistent-Firestore-cache baseline. It explains what is implemented, where caching can help, what it cannot fix, and what a **hypothetical** FastAPI + PostgreSQL + Redis version would change. No Python backend, SQL migration, Redis dependency, infrastructure, or application patch is implemented by this chapter. Code blocks are teaching/design excerpts, not executed production code. Traffic, TTLs and sizes proposed below are design starting points, not measured Nexus requirements.

### Deep-dive reading map

1. [What a cache actually saves](#what-a-cache-actually-saves)
2. [The current Nexus cache stack](#the-current-nexus-cache-stack)
3. [Concrete bottlenecks and cache defects](#concrete-bottlenecks-and-cache-defects)
4. [What to cache in Nexus](#what-to-cache-in-nexus)
5. [Fixing caching while keeping Firebase](#fixing-caching-while-keeping-firebase)
6. [The proposed FastAPI and PostgreSQL boundary](#the-proposed-fastapi-and-postgresql-boundary)
7. [Relational schema and query changes](#relational-schema-and-query-changes)
8. [A production-oriented cache-aside implementation](#a-production-oriented-cache-aside-implementation)
9. [Frontend changes and realtime delivery](#frontend-changes-and-realtime-delivery)
10. [Production failure scenarios and answers](#production-failure-scenarios-and-answers)
11. [Exact Nexus migration surfaces](#exact-nexus-migration-surfaces)
12. [Measurement, tests, and rollout order](#measurement-tests-and-rollout-order)

### What a cache actually saves

A cache is a **reusable copy of an answer**. Before caching a Nexus response, answer five questions:

1. **Whose answer is this?** All employees, members of one board, one assignee, administrators, or one report owner?
2. **Which question produced it?** Board/list, filters, cursor, sort order, page size, evaluation cycle, date range, timezone, and representation version.
3. **How old may it be?** An old chart can be acceptable with an “as of” timestamp. An old authorization decision may expose a private board.
4. **Which writes change it?** A task update can change a list page, an assigned-task view, a completion count, and a team dashboard.
5. **What happens if it disappears?** If losing the cached value loses a completion, audit record, invitation, publication receipt, or pending email, it was not merely a disposable cache.

Consider a board analytics request. Without a shared server cache, ten viewers can each fetch tasks, transfer them, and calculate the same chart. A cached **authorized chart DTO** can reuse the calculation and reduce the response size. Caching the entire raw task tree does not reduce its size; it only changes where the same large payload comes from.

| Mechanism | Work it can save | What it does not automatically save |
| --- | --- | --- |
| React `useMemo` | Repeating a calculation within one mounted UI when dependencies are unchanged | Network traffic for other users, server SQL, persistence after reload |
| React Query cache | Repeated fetches by consumers sharing the same QueryClient/key; loading/refetch/optimistic-update coordination | Cross-user/worker caching; Firebase listeners created outside its query function |
| IndexedDB | Repeat downloads on the same browser/origin and some reload/offline experience | Another employee's cold load; upstream listener traffic that still runs |
| Redis behind FastAPI | Repeated expensive queries/aggregation across backend workers/users when their authorized answer is equivalent | Direct browser Firebase reads that never call that API |
| SQL index | Finding/sorting relevant rows efficiently, including a cache miss | Building every analytical aggregate or eliminating all DB work |
| PostgreSQL buffer cache | Physical page reads from disk | An automatic cache of the final HTTP JSON response |
| Aggregate table/materialized view | Repeated joins/grouping over raw history | Its own refresh/correctness requirements; authorization |
| CDN/browser HTTP cache | Repeated delivery of approved static or explicitly cacheable responses | Private-user access checks or invalidation of unrelated UI stores |

**The key Nexus distinction:** browser caches optimize repeat work **on that browser**. A shared cache optimizes repeat work **across requests to the same backend**. Redis cannot sit invisibly between the current Web SDK and Firebase. Introduce a server read path, or use trusted Firebase summary documents, if the goal is shared aggregation.

A relational database is not automatically slower than Redis. A selective indexed query may already meet the latency target. Adding a Redis round trip, serialization, invalidation, and another failure mode can make a cheap low-reuse read worse. Measure the expensive repeated work first.

### The current Nexus cache stack

The repaired [Firebase initializer](../src/app/utils/init-firebase.ts) uses `getFirestore` with **memory cache by default**. Its compatibility `enableFirestoreCache` helper returns false. The historical 100 MiB persistent configuration is no longer the current default. Firebase Auth's own persistence is separate from Firestore document persistence.

The following layers still exist:

1. **Custom IndexedDB:** [cacheManager.ts](../src/app/utils/cacheManager.ts) stores `{data, timestamp, ttl}` in `firebase-cache/cacheStore`; default TTL is ten minutes. Reads delete expired entries. It supports individual, prefix, batch, and whole-cache operations.
2. **React Query:** boards/home/Teams/new forums/Data Progression each have their own provider/configuration. Several explicit snapshot-driven queries use `staleTime: Infinity`. Main boards provider defaults differ from analytics' nested provider.
3. **Zustand:** [single-board-store](../src/app/boards/_stores/single-board-store.ts) and [tasksStore](../src/app/boards/_stores/tasksStore.ts) hold remote entities/listeners, not just modal state. Teams and Data Progression also persist substantial state.
4. **Evals singleton:** [EvalContext](../src/app/Evals/_context/EvalContext.tsx) plus [Evals/_data](../src/app/Evals/_data/index.ts) owns another cache/listener/aggregation pathway.
5. **RTDB preview cache:** [linkPreviewService](../src/app/boards/_services/linkPreviewService.ts) stores shared preview results in `linkPreviews`, with a 24-hour freshness test.
6. **Local/session storage:** persisted stores, selected filters, legacy identity consumers, and UI preferences.

Current [AuthContext](../src/app/context/AuthContext.tsx) clears the custom cache and selected local/session-storage keys at sign-in/logout. That is a meaningful improvement. It is not a substitute for identity-aware keys, cancellation of in-flight fetches, same-session membership-change handling, or a cross-tab invalidation policy.

**Current server integration behavior also changed:** [integration-metabase.ts](../src/app/lib/integration-metabase.ts) obtains a fresh provider session per request. The old fourteen-hour process token cache is gone. [integration-runtime.ts](../src/app/lib/integration-runtime.ts) uses private/no-store responses and disables implicit fetch caching. There is still no implemented Redis/business-response cache in the manifest or these adapters.

#### `staleTime`, `gcTime`, TTL, and listeners are different

- `staleTime: 30_000` means React Query considers a successful result fresh for thirty seconds. It does **not** mean “poll the database every thirty seconds.” Refetch happens on configured triggers or explicit invalidation.
- `gcTime` controls retention after a query becomes **inactive**. It is not an authorization lifetime and does not periodically purge an actively observed query.
- `staleTime: Infinity` means no age-based staleness. It can be reasonable when a reliable listener is the freshness owner, but a lost listener or missed event needs an explicit recovery path.
- IndexedDB/Redis TTL is an independent storage-expiry policy. Redis may evict before TTL under memory pressure; the browser can clear/deny storage.
- A realtime listener sends changes. Returning an IndexedDB cache hit and then opening a broad listener can improve first paint while still doing almost all the subsequent subscription work.

**Layered-age example:** an IndexedDB entry generated nine minutes ago is returned to a Query function, which labels the successful fetch fresh for another five minutes. The screen may treat roughly fourteen-minute-old source data as fresh. TTLs are not necessarily additive in every execution, but resetting freshness at each layer can extend effective staleness. Carry `generatedAt` / `sourceRevision`; do not silently equate cache-read time with source-read time.

### Concrete bottlenecks and cache defects

These are observed code paths and plausible growth pressures. No production profiling or billing measurement was performed to rank their actual runtime cost.

#### 1. Paginated task cache entries collide

In [boardService.getFilteredListTasks](../src/app/boards/_services/boardService.ts), the current key is:

```ts
const cacheKey = `filtered-tasks:${boardId}:${listId}:${options.userId}:${options.limit}`;
```

The query also uses `options.startAfter` and permissions, but those are absent from the key. A request for page two can hit page one's entry. The stored result also contains a live SDK `DocumentSnapshot`; that is not a suitable durable wire cursor.

**Fix:** cache the full question, with a versioned primitive cursor and effective visibility scope. Do not persist SDK instances. A Firebase version can use ordered field values plus document ID; a PostgreSQL version can use `(position, id)` plus a dataset revision. Add a deterministic tie-breaker to ordering. If reordering changes the dataset during pagination, either restart against a new revision or define a snapshot pagination contract.

**What caching solves:** repeated reads of the *same* authorized page. **What correct key design solves:** returning the right page. A fast incorrect hit is worse than a miss.

#### 2. Nested writes overwrite intended TTLs

The board service's fetch functions write explicit TTLs (for example, two minutes for filtered pages). [getCacheWithFallback](../src/app/utils/cacheManager.ts) then calls `setCache(path, fresh)` again with the ten-minute default. The outer write can overwrite the inner expiry.

**Fix:** let exactly one layer own cache writes and the TTL. Pass a TTL into the wrapper; make the loader return data only. Otherwise changing a comment or local constant may not change effective freshness.

#### 3. A “500-task dashboard” can read far more than 500 tasks

[tasksStore.fetchAllBoardTasksFromServer](../src/app/boards/_stores/tasksStore.ts) performs an unbounded task query for each accessible board, flattens/sorts results, then uses `slice(0, limitCount)`. [boardService.getUserTasksAcrossBoards](../src/app/boards/_services/boardService.ts) similarly fetches per-board assigned tasks and slices in memory.

**Illustration, not a measurement:** twenty accessible boards with two hundred tasks each means up to four thousand task records processed to show a five-hundred-task slice. A warm browser cache can speed revisits; it does not bound a cold read or a newly opened all-task listener.

**Fix order:** narrow/project/paginate at the data source; use a dedicated assigned-task feed and summary counts; then cache the small page/summary. In PostgreSQL, an indexed assignee join with `LIMIT` replaces the browser N+1 fetch pattern. In Firebase, a trusted per-user/task-feed read model or carefully designed collection-group query can avoid per-board fan-out, subject to matching rules and indexes.

#### 4. Pagination and unbounded subscriptions coexist

The [single-board store](../src/app/boards/_stores/single-board-store.ts) supports ten-item pages but opens [subscribeToFilteredListTasks](../src/app/boards/_services/boardService.ts) without a corresponding query limit for each list. “Lazy loading” a card does not prove that its data was not already downloaded.

**Fix:** choose a bounded live window, or receive lightweight change/invalidation events and refetch only the current page. If the whole board truly must be live, make that explicit and cap/test its supported size. Do not sell a viewport optimization as reduced backend reads.

#### 5. Evaluation snapshots and aggregation are repeated

[EvalContext](../src/app/Evals/_context/EvalContext.tsx) subscribes to all evaluations and to overall statistics; [subscribeToOverallStats](../src/app/Evals/_data/index.ts) itself calls `subscribeToAllEvals`. Sidebar and other consumers can establish more listeners. Identical SDK listeners may share transport internally, so this is evidence of duplicate logical ownership/computation, not a measured multiplier of billed reads.

**Fix now:** one dataset subscription, memoized derivation of summaries, explicit refcounts/lifecycle. **Fix at scale:** normalized cycle results with versioned summary read models. Cache finalized cycle summaries across viewers rather than downloading every nested history and recomputing each chart per browser.

#### 6. Directory data and high-churn presence are coupled

[user-data-store](../src/app/stores/user-data-store.ts) listens to whole invitation/presence roots and rebuilds profile state. Each active user emits periodic presence writes. A mostly static display name and a rapidly changing online flag do not need the same cache policy.

**Fix:** separate a minimal display-directory projection from privileged invitation/role records; request only needed profiles; subscribe to relevant presence subsets. For a PostgreSQL redesign, durable profiles stay in SQL and short-lived connection-level heartbeats can live in Redis. An ephemeral presence key is not an attendance or work-hours ledger.

#### 7. Data Progression has multiple validity models

[Query keys](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts) include cycle IDs, but [store.isCacheValid](../src/app/Data-Progression/_stores/dataProgressionStore.ts) checks a single timestamp, and the [context](../src/app/Data-Progression/_context/DataProgressionContext.tsx) may return early when that store is considered valid.

**Fix:** key remote data by tool/cycle/dataset revision; do not let a global “fresh” flag bypass applying a newly selected cycle. Prefer Query as remote-data owner and Zustand for expanded nodes/selection. A cached all-cycles aggregate and a cached single-cycle result are different answers.

#### 8. Monthly reporting overfetches sensitive data

[AdminReport](../src/app/report/AdminReport.tsx), [SelectedUser](../src/app/report/SelectedUser.tsx), and [InHouseUserReport](../src/app/report/InHouseUserReport.tsx) read aggregate monthly documents. A personal chart should not need an all-employee raw payload.

**Fix:** a server returns only the authorized user's metric vector plus an approved aggregate comparison, or an authorized admin slice. Store periodic summaries in SQL/Firebase read models; cache by report period, subject, metric/filter, **audience**, and source revision. Correct the statistical definition before caching it: caching a mislabelled percentile only makes the wrong result cheaper to serve.

#### 9. Link previews are a shared cache opportunity with a bad current key

[linkPreviewService](../src/app/boards/_services/linkPreviewService.ts) derives a key by truncating stripped Base64 to twenty characters. URLs sharing a prefix can collide. A read-only local calculation of that algorithm gave the same key for the synthetic URLs `https://example.invalid/report-a` and `https://example.invalid/report-b`; no URL was fetched. It also keeps a rate counter in one browser process and can perform expensive remote screenshot/download/upload work before task creation finishes.

**Fix:** validate/normalize approved URLs, hash the full normalized URL and provider/version/options, verify the stored canonical URL on a hit, and deduplicate fetches in a trusted worker. Do not strip meaningful query parameters blindly. Block credential-bearing/private/internal destinations and unsafe redirects. Cache public metadata longer, transient failures briefly if appropriate, and decouple optional preview generation from task creation. The browser rate counter is not a shared production quota.

#### 10. Cleanup/refresh is too broad or not connected to the rendered owner

Evals refresh can call shared `clearAllCache`; the alternate [createCachedQueryFn](../src/app/boards/_utils/query-client.ts) can refresh IndexedDB without publishing into the Query/Zustand state actually rendered. Background updates can race with later requests or account changes.

**Fix:** domain-scoped invalidation, one remote-state owner, cancellation/generation checks, and revision-aware application of results. For example, a response started under user A must not populate user B's cache after account switch, even if both visit the same board URL.

### What to cache in Nexus

The values below are **proposed starting contracts**, not current configuration or universal best practices. Set targets from business tolerance and measured mutation/read patterns. “Authorize first” applies to every protected cache hit, not just misses.

| Nexus data | Recommended treatment | Initial freshness/retention idea | Required invalidation / caution |
| --- | --- | --- | --- |
| Approved static training images/code chunks | Browser/CDN cache | Long-lived only with content-hashed/versioned URLs | Do not give unchanged mutable filenames a year-long immutable policy; confidential training content is not automatically public |
| Handbook content/search index | Build/version keyed content | Long-lived per release/version if authorized distribution permits | Current handbook is source-authored: deployment/content version, not a five-minute database poll, is the natural invalidator |
| Board metadata | Small authorized DTO in Query; Redis only if measured reuse justifies it | About 30–120 seconds as an initial bounded-stale policy, or exact revision keys | Membership/visibility checked live; rename/archive/settings change revision |
| Active task-list page | Query plus events; optional short shared/server cache | About 5–15 seconds for a bounded-stale design, or revision-gated reuse | Key must include list/filter/order/page/visibility; old/new lists and assignee feeds affected by mutations |
| Personal task dashboard | Narrow paginated endpoint + summary | About 5–30 seconds if product accepts that lag | Per-user scope; task assignment/completion/membership changes |
| Board/team analytics | Precomputed or SQL aggregate DTO, then cache | About 30–120 seconds for operational dashboards | Show `asOf`; distinguish data revision from refresh time; cache is not the source of completion truth |
| Completed evaluation cycle | Immutable/revisioned summary/result pages | Hours/days per immutable revision | Late correction creates a new revision; authorization still current |
| Latest evaluation overview | Small aggregate, not whole Evals tree | About 30–60 seconds or event/version driven | Import/correction changes the dataset revision; include selected cycle/filter |
| Data Progression distributions | Tool/cycle/dataset-version summaries | About 1–5 minutes, longer for finalized immutable cycles | All-cycles and individual-cycle queries must not share an identity |
| Directory display profiles | Minimal profile projection | About 1–5 minutes | Profile edit/invitation deletion; separate role/authorization records and private HR fields |
| Presence/typing-style status | Ephemeral connection-level Redis data or existing relevant RTDB subscriptions | Example heartbeat 20–30 seconds with expiry 60–90 seconds | These are liveness estimates; a disconnect must not erase another connection; not a payroll record |
| Unread counts / recent notifications | Small authorized projection | Seconds or event-driven | Notification create/read/delete; actual notifications remain durable |
| Finalized monthly report snapshot | Durable snapshot + optional Redis/object-store cache | Long-lived by snapshot revision | User/role scope, retention, corrections, export access revalidation |
| Current-month report | Durable source + refreshable aggregate | About 1–5 minutes if accepted | `asOf` and incomplete-period label; avoid unscoped all-user blobs |
| Public video/link metadata | Trusted provider adapter/worker cache | Hours, with provider policy and deletion behavior considered | Key includes normalized URL/provider/options; do not cache signed/private URLs as public metadata |
| Permission/active-account decisions | Default: authoritative server/DB check | No long-lived content-cache authority | A Redis copy requires an explicit revocation/version contract; do not assume a TTL makes it safe |
| Task writes, invitation/provisioning/email delivery | **Do not response-cache as if they were reads** | Persist idempotency/workflow state where needed | Durable DB transaction/outbox, not “return success from cache” |
| Scheduled-publication receipts / audit logs | **Durable records, not evictable cache** | Retain according to replay/audit policy | Purging a cache must not permit a scheduled item to publish again |
| `/Attendance` placeholder | Nothing meaningful to data-cache yet | Static presentation only | Do not invent an attendance data pipeline to justify Redis |

A policy matrix must include **who may see it**, not just TTL. An admin's complete task page and an ordinary assignee's task page can have identical board/list IDs but different contents. Either cache the final response per principal/visibility class, or cache a server-internal canonical record and apply trusted authorization/projection on every use. Never hand the unrestricted blob to the browser and call client filtering security.

### Fixing caching while keeping Firebase

The most useful first changes do not require PostgreSQL or Redis:

1. Fix query identity, cursor serialization and TTL ownership.
2. Deduplicate listener ownership and clean up all subscriptions; avoid initial `getDocs` plus an equivalent initial snapshot unless that tradeoff is intentional and measured.
3. Bound cold queries and separate summary endpoints/documents from detail pages.
4. Normalize remote-state ownership: Query + one listener adapter, or the existing Zustand subscription store as the single source—not three independently refreshed copies.
5. Scope persistent keys to environment/project, principal, schema and effective permission/data revision. Cancel requests/listeners before clearing data on account changes; use a cross-tab reset/invalidation channel.
6. Keep role/active-user authorization authoritative. A cached browser permission is UI state, not proof for a database operation.
7. Add trusted summary generation for board analytics, finalized Evals and monthly reports. This may be enough without introducing another database service.
8. Only introduce Redis for a measured **server-owned** shared read path. If using Admin SDK behind that path, enforce the policy explicitly: Admin does not inherit client security rules.

An example of corrected TTL ownership, **not applied to application code**:

```ts
// Proposed contract: the loader does not call setCache itself.
async function getOrLoad<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
): Promise<T> {
  const cached = await getCache(key);
  if (cached !== null) return cached as T;
  const fresh = await load();
  await setCache(key, fresh, ttlMs);
  return fresh;
}
```

This fixes only the double-TTL-write issue. It does **not** add concurrency deduplication, authorization, schema validation, stale serving, error semantics, identity scoping, or invalidation. Those must be explicit contracts rather than hidden behind a convenient helper name.

For a browser key, serialize a complete normalized query identity instead of concatenating only resource IDs:

```ts
// Proposed; scope values come from verified session policy, not editable UI inputs.
const identity = {
  schema: 3,
  project: firebaseProjectId,
  principal: currentUserId,
  permissionRevision,
  boardId,
  listId,
  visibility: canViewAll ? "all" : "assigned-to-me",
  order: ["position", "id"],
  limit: pageSize,
  cursor: cursor ? { position: cursor.position, id: cursor.id } : null,
};
// Use stable serialization/hash; do not truncate the first characters of Base64.
```

`permissionRevision` does not currently appear as a complete cross-layer version protocol in Nexus; it is a proposed addition. If it cannot be maintained correctly, keep sensitive data memory-only and force authorized refresh rather than pretending a version field solves revocation by itself.

### The proposed FastAPI and PostgreSQL boundary

**Assumption for this alternative:** keep the Next/React interface, replace Firestore and RTDB business persistence with PostgreSQL behind FastAPI, and add Redis selectively. Authentication and file storage are separate decisions. Firebase Auth can remain as an identity provider during a staged migration; Firebase Storage can remain temporarily or be replaced with a private object-storage service.

```mermaid
flowchart LR
    subgraph BrowserAlternative[Next and React browser]
        Screens[Screens and forms]
        Query[React Query - remote DTOs]
        UIState[Zustand - UI state only]
        Screens --> Query
        Screens --> UIState
    end
    subgraph BackendAlternative[FastAPI boundary - proposed only]
        API[Validated APIs and live authorization]
        Cache[Redis cache adapter]
        Events[Authorized SSE or WebSocket delivery]
        API --> Cache
    end
    PG[PostgreSQL - source of truth]
    Redis[Redis - disposable read cache and optional ephemeral presence]
    Worker[Durable outbox and background worker]
    ObjectStore[Private object storage]
    Identity[Identity provider - may remain Firebase Auth]
    Query -->|HTTP DTOs| API
    Screens -->|sign in| Identity
    API -->|validate identity| Identity
    API -->|authorize, read, transact| PG
    Cache <--> Redis
    PG -->|committed outbox records| Worker
    Worker -->|refresh projections and notify| Events
    Worker -->|optional expensive provider work| Providers[Approved integrations]
    Events -->|invalidate or patch by revision| Query
    API -->|scoped upload or download authorization| ObjectStore
```

PostgreSQL alone does not replace `onSnapshot`, Firebase Auth, Storage URLs, security rules, or Cloud Functions. You must implement those surrounding contracts. Browser database credentials must never be introduced.

#### Authentication choices — choose one coherent API authority

A practical staged option is:

1. Continue real Firebase Auth sign-in.
2. The browser sends its ID token to FastAPI in `Authorization: Bearer ...` over HTTPS, or Next acts as a same-origin BFF.
3. FastAPI verifies the token's signature, issuer, audience, expiry and required identity claims using the provider's supported verifier.
4. It resolves the subject to an application user and checks current active membership/role in the **chosen authoritative store**—PostgreSQL in the completed design.
5. Board/task/forum/report authorization is enforced by backend queries/services, optionally with PostgreSQL RLS as defense in depth.

The existing Iron Session cookie is not automatically readable/compatible in Python. Do not replace verification with a browser-supplied `userId` header. A Next BFF can verify its cookie and use a short-lived audience-bound internal assertion, or FastAPI can own a new secure cookie/session design. If browser cookies authenticate mutations, preserve CSRF/Origin protection. A bearer API and a cookie API have different CSRF handling; neither eliminates XSS risks.

During partial migration, decide where invitations/roles are authoritative and synchronize projections deliberately. Keeping independently editable role copies in RTDB and PostgreSQL would recreate the current system's state-coordination problem at a larger scale.

### Relational schema and query changes

#### Persistence mapping

| Current Nexus structure | Proposed PostgreSQL structure | Why it changes |
| --- | --- | --- |
| `invitedUsers` keyed by app ID | `users`, `identities`, `invitations`, organization memberships | Stable app IDs separate from provider UID/email; unique invitation/identity constraints; private fields separated from directory DTOs |
| Board `members[]` | `board_members(board_id, user_id, role)` | Indexed membership and per-member changes without replacing an entire array |
| Boards and list subcollections | `boards`, `board_lists` with foreign keys | Transactional creation/deletion policy; explicit ordering indexes |
| Task documents with assignee/completion/history arrays | `tasks`, `task_assignees`, `task_completions`, `task_events` | Unique completion per assignee, bounded row growth, concurrent independent updates |
| `team-tasks` mirrored to board tasks | One canonical `tasks` record plus team association | Both screens reference the same task; no second completion/title record to reconcile |
| Separate board/team comments | `task_comments`, optionally `parent_comment_id` | Shared canonical thread if product behavior should be unified; preserve separate discussions only if explicitly required |
| Team members and stats | `teams`, `team_members`, derived summary table/view | Normalize membership; decide whether statistics are computed or durable projections |
| RTDB/new Firestore forums | `forum_categories`, `forums`, `posts`, `post_comments`, likes/read markers | Choose one canonical forum model; preserve legacy IDs in a mapping table during migration |
| Category document containing all forums | Rows under a category FK | Independent updates, pagination, and a smaller invalidation unit |
| Evals nested category/provider/cycle maps | `evaluation_types`, `providers`, `evaluation_cycles`, `evaluation_results` | Query selected cycles/features without downloading all history; finalized versions support long cache reuse |
| Feature/subfeature distributions | `tools`, `features`, `subfeatures`, `distribution_snapshots` or dimension/count rows | Query by tool/cycle/feature; bounded JSONB can hold a small distribution, not an unlimited history blob |
| Monthly all-user metric documents | `user_metric_daily`, monthly aggregates/snapshots | Fetch authorized user or admin page; correct period/timezone and import lineage |
| `work_sessions` | `work_sessions` with a stable unique user/date/source key | Idempotent imports and constraints; not a completed attendance UI by itself |
| Email-keyed notifications | `notifications(recipient_user_id, ...)` | Stable identity, indexed unread/recent queries, explicit retention |
| RTDB scheduled posts/receipts | `scheduled_jobs`, `publication_receipts` or transactional post state | Durable claims, retries and replay protection, independent from cache eviction |
| Presence root | Optional Redis connection-level heartbeat entries | Ephemeral liveness; SQL stores only durable last-seen/audit data if actually required |
| Storage object URLs | `attachments` metadata + object storage | SQL stores object key/ownership/content hash; file bytes remain outside general relational rows |
| RTDB `linkPreviews` | Redis metadata cache + optional SQL canonical asset references | Shared deduplication and safe retention without treating a public preview URL as private authorization |

Nexus is currently an internal single-organization application. `organization_id` in the examples is an **explicit proposed isolation dimension**, not a claim that the current code is multi-tenant. Even one organization benefits from separating environment/project and principal in cache keys; a multi-tenant deployment must include organization scope in both SQL and caching.

#### Core schema excerpt

The following is an illustrative subset of a migration, not a full runnable schema. `organizations` and `users` are assumed already defined. IDs are `text` here to make retaining existing app IDs possible; new UUIDs with a legacy-ID map are another valid choice. Role policy, complete metadata, soft-delete retention and all ancillary tables need explicit product decisions.

```sql
CREATE TABLE boards (
    id text PRIMARY KEY,
    organization_id text NOT NULL REFERENCES organizations(id),
    name text NOT NULL,
    data_revision bigint NOT NULL DEFAULT 1,
    acl_revision bigint NOT NULL DEFAULT 1,
    deleted_at timestamptz,
    UNIQUE (organization_id, id)
);

CREATE TABLE board_members (
    organization_id text NOT NULL,
    board_id text NOT NULL,
    user_id text NOT NULL REFERENCES users(id),
    can_manage boolean NOT NULL DEFAULT false,
    PRIMARY KEY (board_id, user_id),
    FOREIGN KEY (organization_id, board_id)
      REFERENCES boards(organization_id, id)
);
CREATE INDEX board_members_by_user ON board_members(user_id, board_id);

CREATE TABLE board_lists (
    id text PRIMARY KEY,
    organization_id text NOT NULL,
    board_id text NOT NULL,
    name text NOT NULL,
    position integer NOT NULL,
    UNIQUE (organization_id, board_id, id),
    FOREIGN KEY (organization_id, board_id)
      REFERENCES boards(organization_id, id)
);

CREATE TABLE tasks (
    id text PRIMARY KEY,
    organization_id text NOT NULL,
    board_id text NOT NULL,
    list_id text NOT NULL,
    title text NOT NULL,
    status text NOT NULL CHECK (status IN ('todo', 'in-progress', 'review', 'done')),
    position integer NOT NULL,
    row_version bigint NOT NULL DEFAULT 1,
    created_by text NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (organization_id, board_id, list_id)
      REFERENCES board_lists(organization_id, board_id, id)
);
CREATE INDEX task_page ON tasks(organization_id, board_id, list_id, position, id);

CREATE TABLE task_assignees (
    task_id text NOT NULL REFERENCES tasks(id),
    user_id text NOT NULL REFERENCES users(id),
    PRIMARY KEY (task_id, user_id)
);
CREATE INDEX assigned_tasks_by_user ON task_assignees(user_id, task_id);

CREATE TABLE task_completions (
    task_id text NOT NULL,
    user_id text NOT NULL,
    completed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (task_id, user_id),
    FOREIGN KEY (task_id, user_id) REFERENCES task_assignees(task_id, user_id)
);
```

These constraints establish that a task's list is in the same board/organization and that a completion belongs to an assignee. They do not alone enforce who may issue a write. Server authorization remains necessary. Cascading deletion is intentionally not specified here: choose retention/audit behavior rather than silently erasing an employee's historical actions.

#### Replace broad loads with selective queries

A task-page repository can implement this **parameterized query shape**:

```sql
SELECT t.id, t.title, t.status, t.position, t.row_version, t.updated_at
FROM tasks AS t
WHERE t.organization_id = :organization_id
  AND t.board_id = :board_id
  AND t.list_id = :list_id
  AND (:status IS NULL OR t.status = :status)
  AND (
    :can_view_all
    OR EXISTS (
      SELECT 1 FROM task_assignees AS a
      WHERE a.task_id = t.id AND a.user_id = :user_id
    )
  )
  AND (
    :after_position IS NULL
    OR (t.position, t.id) > (:after_position, :after_id)
  )
ORDER BY t.position, t.id
LIMIT :page_size_plus_one;
```

The backend derives `can_view_all`; it is not a request-controlled privilege. Validate both cursor fields together, cap page size, bind parameters, and whitelist any selectable sort. A real query builder can omit inactive predicates instead of using every optional `OR` form; check its actual plan. Fetch one extra row to calculate `hasMore` and return a primitive opaque cursor, not a database/SDK object.

For reordered live task lists, include a source revision in the cursor and restart on a revision mismatch. Otherwise keyset pagination can still skip/repeat records when the ordering itself changes. Keyset pagination is not automatically a historical snapshot.

For analytics, fetch/aggregate the needed columns in SQL or a maintained summary rather than sending full task documents to each browser. Add indexes after inspecting the real predicates and plans, not one index for every field. `EXPLAIN ANALYZE` **executes** its statement; it was not run here and must not be casually applied to production mutation queries.

### A production-oriented cache-aside implementation

#### First understand ordinary cache-aside

For an authorized read:

```text
authenticate -> authorize -> build complete cache key -> Redis GET
  hit  -> validate cached DTO -> return
  miss -> query PostgreSQL -> construct DTO -> Redis SET with expiry -> return
```

For a write:

```text
authenticate -> authorize -> PostgreSQL transaction -> COMMIT
  -> invalidate/version affected read models -> notify interested clients
  -> return committed authoritative result
```

PostgreSQL is the source of truth. Redis is allowed to be empty. An expired cache entry is a miss, not a lost task. A failed cache fill must not roll back an already-committed business write or cause the API to report that the SQL write failed.

**Do not invalidate before commit:** another request can repopulate the old value while the transaction is still uncommitted. **But invalidating after commit is also not sufficient for strict freshness**, because an older read can finish later and put the old value back.

#### The stale-refill race, and why versions matter

```text
Reader A: cache miss; starts reading task list at revision 8
Writer B: commits a task update (revision 9), deletes the cache key
Reader A: finishes; SETs the revision-8 payload into that same key
Reader C: receives old data even though invalidation ran
```

For Nexus active collaboration, a stronger option is **authoritative revision-gated keys**:

- A task/list mutation changes the data and increments a data revision in the **same SQL transaction**.
- Membership/visibility changes update an ACL revision. User/organization permission changes update a permission epoch/version as appropriate.
- Each request checks current access and reads the relevant revision from the **primary** database.
- The response cache key includes those revisions and the complete question.
- A cache miss reads the revision and data in a consistent snapshot, then fills that version's key.

Now Reader A may still cache `tasks:v8`, but readers whose database check sees revision 9 request `tasks:v9`. The late fill cannot poison the current revision's key. Old keys expire naturally; deleting all prior variants is a memory optimization, not the only correctness mechanism.

This works **only if every relevant writer increments the correct revision**: task services, membership edits, imports, admin scripts, workers, deletion paths, and future endpoints. If the response contains author display names or comment counts, their dependencies must also be versioned, or they must be separately fetched/projected. A version protocol is not a magic label attached to one API.

A board-wide revision is easy to reason about but invalidates every board page and introduces a shared row update on each mutation. That can become a hot spot. Start simple for Nexus; evolve to list/task/summary-specific revisions when measured contention or cache churn warrants the complexity.

**Freshness boundary:** this design gives a consistent authorized snapshot at the request's database check. A request begun before a concurrent commit can legitimately complete with an earlier revision. Returning a committed mutation DTO, rejecting older revisions in the browser, and reading subsequent requests from the primary provide read-your-writes behavior. It is not a promise that every open screen updates instantaneously at commit time.

#### Cache key example

Human-readable shape:

```text
nexus:<environment>:api-v3:
  org:<organization>:
  user:<principal>:
  permission:<epoch>:
  board:<board>:
  acl:<acl-revision>:
  data:<data-revision>:
  query:<sha256-of-normalized-filters-cursor-projection>
```

In code, hash the complete normalized identity; do not concatenate arbitrary raw search strings or include tokens/emails. Use a stable JSON representation. A server may share a cache entry across an established identical visibility class to improve hits, but **per-principal final-response caching is the safer initial choice**. Never key a private response only by URL or only by board ID.

#### FastAPI resource lifetime

These excerpts describe proposed modules; they are not files currently in this repository. The pool values are intentionally illustrative. Select capacities from the database connection budget, number of processes, worker concurrency and load tests.

```python
# Proposed resource setup; not executed by this documentation pass.
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = create_async_engine(
        os.environ["DATABASE_URL"],
        pool_pre_ping=True,
        pool_size=5,       # per process, not a deployment-wide limit
        max_overflow=5,
    )
    app.state.sessions = async_sessionmaker(engine, expire_on_commit=False)
    app.state.redis = Redis.from_url(
        os.environ["REDIS_URL"],
        decode_responses=True,
        socket_connect_timeout=0.05,
        socket_timeout=0.05,
        max_connections=20,
    )
    try:
        yield
    finally:
        await app.state.redis.aclose()
        await engine.dispose()

app = FastAPI(lifespan=lifespan)
```

One pool per process avoids opening a connection for every request. It does **not** mean all processes share Python memory. A module-level dict or `functools.lru_cache` is process-local, so four API workers can hold four incompatible copies. Share reusable data through Redis when needed, not one global `AsyncSession`. Each request/concurrent task must have its own session.

FastAPI dependency-result caching is also normally within a request; it is not automatically a cross-request response cache. A startup settings cache is a different use case from a board task cache.

#### Typed cached payloads and bounded failure handling

```python
# Proposed cache DTO/adapter excerpt. PostgreSQL authorization is outside this helper.
import asyncio
import hashlib
import json
import secrets
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from redis.asyncio import Redis
from redis.exceptions import RedisError

class TaskDTO(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    title: str
    status: str
    position: int
    row_version: str      # bigint versions represented without JS precision loss
    updated_at: datetime

class TaskPage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[TaskDTO] = Field(max_length=100)
    next_cursor: str | None
    revision: str
    generated_at: datetime

def task_page_cache_key(identity: dict) -> str:
    canonical = json.dumps(identity, sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256(canonical.encode()).hexdigest()
    # identity includes trusted environment, organization, principal, policy/ACL/
    # data revisions, list, projection, filters, order, cursor and limit.
    return f"nexus:task-page:v3:{digest}"

async def cache_get_page(redis: Redis, key: str) -> TaskPage | None:
    try:
        async with asyncio.timeout(0.05):
            raw = await redis.get(key)
        if raw is None or len(raw.encode()) > 256 * 1024:
            return None
        return TaskPage.model_validate_json(raw)
    except (RedisError, TimeoutError, ValidationError):
        # Count failures/misses without logging response bodies or tokens.
        return None

async def cache_put_page(redis: Redis, key: str, page: TaskPage) -> None:
    raw = page.model_dump_json()
    if len(raw.encode()) > 256 * 1024:  # illustrative application cache budget
        return
    try:
        async with asyncio.timeout(0.05):
            await redis.set(key, raw, ex=30 + secrets.randbelow(7))
    except (RedisError, TimeoutError):
        # An optional cache failure must not change the successful DB result.
        pass
```

The explicit DTO excludes ORM instances, Firestore snapshots, functions and credentials. Size limits prevent a cache from becoming an unbounded all-user data dump. TTL jitter reduces synchronized expiry, but it does not solve a hundred requests missing **the same** hot key. The fifty-millisecond Redis deadline is an example to tune; it is not measured suitable for every network.

Redis exceptions are deliberately narrow. Do not catch every exception around authentication/SQL and return `[]`; a permission error, database outage, malformed payload, and a genuine empty page are different outcomes. In production, record cache failures, corruption, timeouts, and fill skips as metrics even if the endpoint still succeeds through SQL.

#### The read endpoint and repository contract

The following route uses proposed helper interfaces so the important transaction and trust order is visible. It is **not a complete drop-in FastAPI application**. `authenticated_principal`, `validated_task_page_request`, and the repository methods must be implemented and tested; they are not authentication bypass stubs or functions already in Nexus.

```python
# Proposed route excerpt; helper implementations described below are required.
from fastapi import Depends, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy import text

@app.get("/api/v1/boards/{board_id}/tasks")
async def list_tasks(
    board_id: str,
    request: Request,
    principal=Depends(authenticated_principal),
    page_request=Depends(validated_task_page_request),
):
    redis = request.app.state.redis
    cached = None

    async with request.app.state.sessions() as session:
        async with session.begin():
            # This is the first statement in this transaction.
            await session.execute(text(
                "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"
            ))
            grant = await repository.authorize_board_and_revision(
                session, principal, board_id
            )
            # grant is derived from live active user/org/board membership,
            # not from browser-submitted role, canViewAll, or a Redis entry.
            if (
                page_request.cursor_revision is not None
                and page_request.cursor_revision != grant.data_revision
            ):
                raise HTTPException(409, detail={"code": "CURSOR_STALE"})

            identity = repository.cache_identity(grant, page_request)
            key = task_page_cache_key(identity)
            cached = await cache_get_page(redis, key)
            if cached is not None and cached.revision != str(grant.data_revision):
                cached = None

            if cached is None:
                # Authorization, revision and result use the same SQL snapshot.
                page = await repository.load_authorized_task_page(
                    session, grant, page_request
                )
            else:
                page = cached

    # The DB transaction/connection is released before an optional cache SET.
    if cached is None:
        await cache_put_page(redis, key, page)

    return JSONResponse(
        content=jsonable_encoder(page),
        headers={"Cache-Control": "private, no-store"},
    )
```

Required helper behavior:

- `authenticated_principal`: verify identity cryptographically; resolve the permitted organization context. Do not accept an unchecked JWT, request role, user ID, or organization header as authority.
- `validated_task_page_request`: validate list ID, filters/order/page cap and paired cursor values; decode/verify an opaque cursor; bind it to the same board/list/filter/sort contract. It is acceptable to reject a stale cursor and restart the page.
- `authorize_board_and_revision`: use the **primary database** to check active user, enabled organization membership, live board membership/admin exception, non-deleted board, and field/row visibility. Return current data/ACL/permission versions. A missing grant fails closed.
- `cache_identity`: include all result-affecting parameters and all policy/projection versions, not just resource IDs. The backend determines visibility.
- `load_authorized_task_page`: use the same transaction/session and grant; apply scope/assignee filters in SQL; load one extra row; return a validated `TaskPage` with primitive cursor, original generation timestamp and revision. No secret fields enter that DTO.

The example intentionally performs a small indexed SQL authorization/version lookup **even on Redis hits**. Redis saves the larger task query and response construction, not every database operation. This tradeoff is worthwhile only when the heavier read is meaningfully expensive. For an immutable evaluation result, a small current authorization check plus a long-lived versioned payload is often a particularly good fit.

The cache GET is bounded while a connection is checked out. Do not wait on a long cache-fill lock or external provider inside this transaction. If connection pressure is high, use a two-phase design: obtain a gate, try Redis, and on a miss open a fresh consistent transaction that **rechecks** policy/revision before loading/filling. Do not mix an old revision from one snapshot with new payload data from another.

#### Writes: transaction first, cache coherence second

For a task completion, the SQL path should be approximately:

```text
BEGIN
  authorize current actor and lock the records needed for the chosen policy
  lock the canonical task (consistent lock ordering across all writers)
  verify that actor is an assignee
  insert task_completions(task_id, user_id) with a uniqueness constraint
    duplicate retry -> return existing outcome, not another completion
  recompute completion state using authoritative assignees/completions
  update task + row_version
  increment affected list/board/read-model revision(s)
  insert a durable outbox event with event ID and aggregate revision
COMMIT
return authoritative task DTO and revision
```

Assignee changes must coordinate with the same task/completion invariant; `ON CONFLICT` alone does not make the *derived all-assignees-complete flag* correct under concurrent changes. Use a consistent row-lock/transaction strategy, handle deadlocks/serialization retries safely, and keep external side effects outside a retryable transaction.

For Nexus's existing board/team duplication, the better relational model uses **one task**. Updating a task then changes what both screens query; no best-effort second task write is needed. If team and board records intentionally represent different business things, keep both with an explicit transactional relationship rather than silently calling them the same task.

A minimal durable outbox shape could be:

```sql
CREATE TABLE outbox_events (
    id uuid PRIMARY KEY,
    organization_id text NOT NULL REFERENCES organizations(id),
    aggregate_type text NOT NULL,
    aggregate_id text NOT NULL,
    aggregate_revision bigint NOT NULL,
    event_type text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz
);
CREATE INDEX pending_outbox_events
  ON outbox_events(created_at, id) WHERE processed_at IS NULL;
```

The event is committed with the task. A worker can refresh projections, invalidate relevant client queries, or issue integration jobs. If it crashes after processing but before acknowledgement, processing may repeat: consumers must be idempotent. This is generally **at-least-once processing**, not “exactly once because Redis exists.” Provider-specific idempotency/receipts are still necessary for email or employee provisioning.

Revision-gated server keys tolerate delayed outbox invalidation because current reads choose the new revision. The outbox is still important for live UI events, summary refreshes and side effects. If using a simpler unversioned cache, outbox invalidation plus bounded TTL improves recovery but does not by itself remove the stale-refill race.

#### A cache invalidation dependency map

| Mutation | Affected read models | What should happen |
| --- | --- | --- |
| Create/update/move/delete task | Old/new list pages, personal task feeds, board/team summaries, task detail | Commit canonical row change + relevant revisions; event invalidates visible pages; return committed DTO to writer |
| Change assignees / complete task | Task detail, assignee feeds, completion counts and analytics | Transactional invariant; invalidate both previous and new assignee scopes |
| Remove board member / change role | Board access, task pages, subscriptions, affected user dashboards | Live authorization changes immediately for subsequent checks; bump policy/ACL revision; close/recheck streams and purge inaccessible client state |
| Approve/private/delete forum post | Forum feed variants, post detail, moderation queue, counts | Include audience/status changes in revision dependency; never promote a draft/private cached blob into a public key |
| Import/correct Evals | Selected cycle/provider/type summaries and relevant comparisons | Publish a new dataset revision; invalidate only dependent summaries, not all browser caches |
| Import Data Progression data | Tool/cycle/category/feature distributions and all-cycle rollups | Version the relevant dataset; Evals is not automatically its producer, so do not invent a dependency |
| Generate/correct monthly report | That period's subject/admin snapshots and exports | New snapshot revision; authorize retrieval/download independently |
| Edit a display profile | Profile DTO, any response embedding that name/photo | Version or separate the embedded projection; do not invalidate authorization solely because an avatar changed |

### Frontend changes and realtime delivery

#### Before: a browser service knows the database schema

The current board service constructs Web SDK collections/queries and subscriptions:

```ts
// Simplified current pattern; see boardService.ts for complete behavior.
const q = query(
  collection(db, 'boards', boardId, 'tasks'),
  where('listId', '==', listId),
  orderBy('position', 'asc'),
);
const snapshot = await getDocs(q);
return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
```

The browser understands collection paths, timestamp objects, role-dependent query clauses and cache storage. SQL must not be substituted directly into this browser service.

#### After: a browser service knows an HTTP contract

```ts
// Proposed API adapter, not added to Nexus source.
async function getTaskPage(
  boardId: string,
  input: { listId: string; status?: string; limit: number; cursor?: string },
  signal?: AbortSignal,
): Promise<TaskPageDto> {
  const user = auth.currentUser; // identity provider retained for staged migration
  if (!user) throw new Error('Authentication required');
  const token = await user.getIdToken();
  const params = new URLSearchParams({
    list_id: input.listId,
    limit: String(input.limit),
  });
  if (input.status) params.set('status', input.status);
  if (input.cursor) params.set('cursor', input.cursor);

  const response = await fetch(
    `/api/v1/boards/${encodeURIComponent(boardId)}/tasks?${params}`,
    { signal, headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' },
  );
  if (!response.ok) throw await readApiError(response);
  return parseTaskPage(await response.json()); // validate DTO shape at the boundary
}
```

`/api/v1` here assumes a **proposed** same-origin reverse proxy/BFF route to FastAPI, not an existing Next handler. `TaskPageDto`, `parseTaskPage`, and `readApiError` are proposed typed boundary helpers. The endpoint returns ISO UTC date strings and explicit version strings; an adapter replaces Firebase-specific `Timestamp.toDate()` calls. Do not pass a role, author ID, or `canViewAll` flag that the server trusts as authority.

A proposed Query hook can retain loading/error UX while removing duplicated remote state from Zustand:

```ts
const boardTaskPrefix = (scope: ViewerScope, boardId: string) => [
  'nexus', scope.environment, scope.organizationId, scope.userId,
  scope.permissionRevision, 'boards', boardId, 'tasks',
] as const;

function useTaskPage(scope: ViewerScope, boardId: string, input: TaskPageInput) {
  return useQuery({
    queryKey: [...boardTaskPrefix(scope, boardId), input],
    queryFn: ({ signal }) => getTaskPage(boardId, input, signal),
    staleTime: 10_000,     // proposed, not a polling interval
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: (attempt, error: ApiError) =>
      attempt < 2 && error.status !== 401 && error.status !== 403
        && error.status !== 409,
  });
}
```

Every `input` value affecting results must be normalized and included: list, cursor, limit, status and any later filter/order. User IDs in the client key protect UI separation, **not server authorization**. The session/backend must supply the real identity and current scope. Keep this private remote data memory-only initially; persist UI preferences separately.

For a mutation:

1. Cancel overlapping Query requests before optimistic UI changes.
2. Snapshot the relevant cached result if using optimistic rollback.
3. Submit the mutation with expected row version or an idempotency key where appropriate.
4. On success, use the returned authoritative DTO/revision; invalidate related pages/summaries.
5. On error, rollback that mutation carefully. A blanket restoration of an old snapshot can overwrite a newer successful concurrent edit; prefer per-operation patches or refetch when unsure.
6. On `409`, show/reconcile the conflict rather than blindly retrying stale user intent.

#### Replacing `onSnapshot` correctly

FastAPI + PostgreSQL does not send Firebase-style snapshots automatically. Options:

- **Polling:** easiest first implementation. Poll only active screens with a measured interval, pause when hidden where appropriate, and use revision/ETag checks if useful. It is less infrastructure but creates read traffic and bounded delay.
- **SSE:** useful for one-way notifications such as “board revision changed; refetch these keys.” Use an authenticated connection. Native EventSource does not provide arbitrary Authorization headers; use a same-origin cookie/BFF design or a supported fetch-streaming implementation. Never put long-lived bearer tokens in URLs.
- **WebSockets:** useful when client-to-server realtime actions/presence justify bidirectional transport. Authentication, per-channel authorization, backpressure, reconnects and cleanup are additional responsibilities.

The durable database outbox drives change delivery. Redis Pub/Sub can distribute **hints** among API/stream workers, but it is at-most-once and does not replay messages to a disconnected subscriber. On reconnect, the browser must fetch an authoritative snapshot or replay from a properly retained durable event log. A Stream/event log needs its own retention/consumer recovery policy; naming a channel “realtime” does not make it durable.

Use monotonic per-aggregate revisions. Ignore an older response/event after a newer one was applied. If there is a sequence gap, invalidate/refetch; do not infer that an absent event means nothing changed. Check channel access before subscription and after membership changes; authorizing the initial websocket handshake forever is not sufficient.

The frontend must recover if events are delayed or lost: refetch on focus/reconnect/manual refresh and resynchronize from authoritative snapshots. If the product requires a maximum staleness bound while a screen stays open and focused, add a low-frequency foreground revision poll or another reliable resync trigger; `staleTime` alone does not trigger that poll. Strict mutation correctness belongs to SQL transactions, not UI event order.

#### Offline behavior is a separate migration decision

A FastAPI HTTP endpoint does not inherit the Firebase SDK's offline write/reconnect behavior. Query can display previously fetched data, but that does not make an offline mutation durable or accepted. Initially, make offline edits clearly pending/disabled and preserve local drafts separately from confirmed server state.

If offline editing is a real requirement, design a principal-scoped client outbox with unique mutation IDs, expected row versions, bounded retention and an explicit replay/conflict policy. Reauthenticate and reauthorize every replay, never persist bearer tokens inside queued payloads, and do not replay one employee's unsent actions after another signs in. Server idempotency must make retries safe. A queued task completion is not a committed completion, and a read cache is not a durable command queue.

### Production failure scenarios and answers

All examples below are tied to Nexus feature classes. They generalize to other applications without assuming anything about other repositories in this workspace.

#### A. Cache stampede: many employees open the same report

**Problem:** a popular Evals/report key expires at shift start; hundreds of requests all miss and run the same aggregation. A high average hit rate does not prevent this tail-latency spike.

**Answer:** combine per-key request coalescing, TTL jitter across keys, and optionally stale-while-revalidate for approved non-authoritative analytics. A short Redis lease (`SET ... NX PX ...`) can choose a filler. Use a random owner token and compare-and-delete release; a delayed worker must not delete a newer worker's lock. Waiters need a bounded wait and an explicit retry/stale/SQL-fallback policy.

**Important:** a filler can outlive its lease, so duplicate computation is still possible. This lock is a performance optimization, **not the correctness lock for task completion, payroll, invitations or publication**. Versioned cache keys and SQL constraints remain authoritative. Do not hold a DB connection while waiting indefinitely for a cache lease.

#### B. Stale data after a task write

**Problem:** the author sees a successful completion, then an older fetch/replica/cache response renders the task incomplete.

**Answer:** return the committed DTO/version, use the primary for consistency-sensitive follow-up gates, reject older client revisions, and use the revision-key strategy above. A TTL-only task cache means accepting a stated staleness window; it is not equivalent to read-your-writes.

**Replica trap:** even after invalidating Redis, a read replica can return pre-commit data. Cache invalidation does not remove replication lag. Never derive a current authorization/data-version gate from a lagging replica if the contract requires immediate subsequent-read freshness.

#### C. A member is removed while a private board is cached

**Problem:** a server returns an old authorized response because Redis has it, or a browser keeps displaying cached content after it loses access.

**Answer:** authorize before every protected server cache hit; version policy/ACL scope; stop/recheck streams and clear inaccessible browser state. Live DB authorization failure must not fall back to an older “allowed” cache entry. A server cannot revoke screenshots or information already downloaded; minimize disk persistence on shared machines and define retention honestly.

Do not “solve” this with `ttl=300` on permissions unless a five-minute revocation window is explicitly accepted. Changes to a display profile can tolerate stale data; changes to access often cannot.

#### D. Redis is slow, unavailable, or full

**Problem:** the cache becomes a new outage dependency, or fail-open sends all traffic to SQL and overloads it.

**Answer:** short deadlines, limited retries, circuit breaking, bounded DB pool/concurrency, and backpressure. Healthy authorized reads can bypass Redis to PostgreSQL. Protect the database from a sudden all-miss surge; shed optional analytics work rather than exhausting every connection needed for core task writes.

**If PostgreSQL is unavailable:** do not serve protected board/report content merely because Redis is alive when current authorization cannot be established. Fail closed for those reads. A previously approved public immutable handbook asset is a different class. Serving stale private analytics requires a deliberate, still-valid authorization path and a bounded policy—not an accidental catch-all.

#### E. Multi-process caches disagree

**Problem:** one FastAPI worker invalidates its Python dict but the next request reaches another worker. The apparent bug comes and goes with load balancing.

**Answer:** keep any L1 in-process cache tiny/short-lived or explicitly invalidated, and use shared Redis when cross-worker reuse is needed. Avoid caching correctness-critical permission state in an unmanaged dict. Pool sizes and concurrency limits are per process; the total deployment budget is the sum across workers/replicas/background jobs.

#### F. Expiry is not the same as memory management

**Problem:** millions of user/filter/cursor combinations fill Redis even though each key has a TTL.

**Answer:** explicit `maxmemory`, an appropriate eviction policy for a **disposable cache**, payload/key-size caps, short retention for low-reuse pages, and admission policy. Cache only hot/common aggregates if personalized pages have low reuse. Measure evictions and fill amplification.

Do not place replay receipts, durable queues, critical rate-limit state or correctness locks in the same freely evictable cache pool. Redis logical database numbers do not provide separate `maxmemory` resource budgets. Choose genuine isolation/persistence according to the data's semantics.

#### G. Key cardinality destroys the hit rate

**Problem:** every dashboard request includes a new `end = now()` timestamp or a slightly different filter spelling, so no two keys match. [useBoardAnalytics](../src/app/boards/_hooks/useBoardAnalytics.ts) initializes exact Date-based timeframe values; this is a concrete place to examine key reuse across mounts.

**Answer:** normalize filters, stable sort names and page limits. For a “last thirty days” chart, a minute-aligned `asOf` bucket may be acceptable; state that rounding in the contract and chart label. For an exact time-range export, preserve the exact range and accept lower reuse. Do not round authorization, financial finalization, or user-entered boundaries silently.

#### H. Caching an error as an empty answer

**Problem:** a database permission/index/network error is caught and converted to `[]`; the empty result is cached for ten minutes and looks like “no tasks.” Some current Nexus readers already convert read errors to empty arrays/null.

**Answer:** distinguish `empty`, `forbidden`, `not found`, `temporarily unavailable`, and `corrupt data`. Cache successful empty pages if appropriate. Brief negative caching for a genuine 404 may be useful **after authorization**, but invalidate it on creation and avoid existence leaks. Do not cache authentication errors or provider 5xx responses as successful business results.

#### I. Stale-while-revalidate hides indefinite staleness

**Problem:** each successful cache read resets the timestamp, refresh keeps failing, and the chart looks permanently fresh.

**Answer:** preserve the original source/generation timestamp. Store explicit `freshUntil` and `staleUntil`; set Redis retention to the hard expiry, not merely the fresh interval. After `freshUntil`, serve stale only for approved data classes while one refresh runs. After `staleUntil`, return an error/degraded state. Always label stale analytics with its real `asOf`.

This is suitable for a non-critical historical trend, not a permission decision, task mutation acknowledgement, or publication receipt.

#### J. Optimistic frontend caches conflict with each other

**Problem:** Query says a task is done, Zustand still has an older task, IndexedDB repopulates it after a reload, and a late listener overwrites the optimistic state.

**Answer:** one remote-data owner per feature, shared typed DTO/version rules, and a controlled listener adapter. Keep modal/filter/drag state in Zustand, remote results in Query in the proposed SQL design. In the current Firebase implementation, retaining the existing subscription store as the owner is also valid if redundant remote Query copies are removed deliberately.

Optimistic UI is not a backend consistency mechanism. A database rejection must be visible; do not persist optimistic success indefinitely without confirmation.

#### K. Mutable or private assets are cached incorrectly

**Problem:** a replaced training image keeps appearing old for a year, or a private attachment URL is served from a public cache after access changes.

**Answer:** public immutable headers only for content-addressed/versioned assets approved for public distribution. For private attachments, cache internal metadata separately from short-lived signed URLs; never serve a cached signed URL past its validity, and re-authorize download issuance. Define CDN origin/access behavior rather than assuming a database ACL protects already-issued object URLs.

The root Nexus HTML contains session-dependent state; it must not become a globally shared page cache merely because most of the screen looks similar for employees.

#### L. Preview caching leaks internal URLs or is poisoned

**Problem:** an employee pastes an internal URL, which is sent to an external screenshot provider; a prefix-key collision returns another page's preview; a provider redirects to an unsafe target.

**Answer:** trusted URL policy, allowed schemes/hosts where appropriate, full-key hashing and canonical-URL verification, response/body limits, deadlines, redirect/DNS protections, HTML sanitization, and tenant/audience scope for any non-public metadata. Cache safety is not just TTL. Do not let a cache convert arbitrary network fetching into a trusted API.

#### M. An import or write needs idempotency, not a read cache

**Problem:** the client times out after task creation, invitation, email delivery, or employee provisioning and retries. A response cache cannot know whether the first side effect occurred.

**Answer:** a durable idempotency record keyed by principal + operation + caller key, with a request-body hash and recorded outcome. Persist it with the business operation when possible; reject reuse with a different body. Use a transactional outbox for external work, and provider idempotency/reconciliation where available. Redis-only state can expire or be lost at exactly the moment the retry arrives.

The repaired scheduled-post receipts in Nexus are an example of **durable replay protection**. They should not be swept with `clearAllCache` or moved into an evictable cache merely to save reads.

#### N. Cached counts become a competing source of truth

**Problem:** the UI increments a Redis unread/like/completion count but the SQL write fails, or retries increment it twice.

**Answer:** commit the durable notification/like/completion first, with a uniqueness/idempotency invariant. Maintain counts as a projection using idempotent events or recomputation. Cache the projection; rebuild it from source when necessary. Define whether a UI count may be approximate and how it is reconciled. For task completion, the authoritative transaction must not depend on a cached count.

### Exact Nexus migration surfaces

The following is a **change map**, not a list of changes already made. Existing component props can be preserved through adapters, but every persistence call and its security/consistency contract must be accounted for.

| Current file / area | Hypothetical change | What remains reusable |
| --- | --- | --- |
| [utils/init-firebase.ts](../src/app/utils/init-firebase.ts) | Stop exporting Firestore/RTDB clients for migrated domains; retain only chosen Auth/Storage adapters during transition | Environment isolation principles, explicit sandbox/live configuration |
| [context/AuthContext.tsx](../src/app/context/AuthContext.tsx), [session identity](../src/app/lib/session-identity.ts) | Choose token/BFF authority; resolve invitations/roles from one trusted store; propagate logout/account change to API/Query/event layers | Login screen, secure session intent, cache-clear UX |
| [boards/_services/boardService.ts](../src/app/boards/_services/boardService.ts) | Replace browser DB calls with typed API adapter; move author validation, membership, task invariants, transactions and analytics to FastAPI services/repositories | Feature-level method interface can remain temporarily to reduce UI churn |
| [single-board-store](../src/app/boards/_stores/single-board-store.ts), [tasksStore](../src/app/boards/_stores/tasksStore.ts), [boards-store](../src/app/boards/_stores/boards-store.ts) | Remove Firebase listener and duplicate remote-entity ownership; retain UI selections/drag/modal state or introduce adapters in stages | Stable selectors and presentation interactions, after reviewing assumptions |
| [boards query hooks](../src/app/boards/_queries/single-board-queries.ts) | `queryFn`/`mutationFn` call API; complete keys, AbortSignal, 401/403/409 handling, revision-aware invalidation | Query loading/error/optimistic mutation patterns |
| [team-service](../src/app/Teams/_services/team-service.ts), [team-task-service](../src/app/Teams/_services/team-task-service.ts) | Normalize membership; one canonical task; use SQL transactions instead of cross-document mirror writes | Team forms, table/card layouts, selection flow |
| [useTeamTasks](../src/app/Teams/_hooks/useTeamTasks.ts) | Replace all-task snapshot with authorized paginated queries + lightweight events | The consuming view model can retain task grouping/filter UI |
| [legacy forums](../src/app/forums/page.tsx), [new forum services](../src/app/forumshift1/_services/postService.ts) | Choose canonical forum schema and migrate legacy IDs; move privacy/moderation and publication authority to API/worker | Rich editor, sanitized renderer, moderation controls and reusable components |
| [user-data-store](../src/app/stores/user-data-store.ts), [Header](../src/app/components/Header/Header.tsx) | Minimal directory API, user-keyed notifications, scoped realtime channels, connection-level presence | Avatar, navigation, notification presentation |
| [Evals/_data/index.ts](../src/app/Evals/_data/index.ts), [EvalContext](../src/app/Evals/_context/EvalContext.tsx) | Fetch selected cycle/provider summaries; replace broad singleton subscriptions with query/event contracts | Chart transforms that match agreed metric semantics |
| [Evals SettingsModal](../src/app/Evals/_components/SettingsModal.tsx), [Metabase adapter](../src/app/lib/integration-metabase.ts) | Submit an authorized import job; worker validates and writes SQL in a controlled pipeline, versions results and exposes job status | Input validation intent, provider allowlist, current safety limits |
| [Data Progression query/context/store](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts) | API query by tool/cycle/revision; one remote-data owner; SQL/summary distributions | Drill-down views/charts; fixed tool assumptions need an explicit decision |
| [report screens](../src/app/report/page.tsx) | Fetch authorized subject/admin summary DTO; versioned exports/snapshots | Chart/export UI where compatible; correct labels/formats before reuse |
| [linkPreviewService](../src/app/boards/_services/linkPreviewService.ts) | Safe worker-side preview generation, shared cache, stable asset references, asynchronous status | Preview cards and fallback presentation |
| [Functions worker](../functions/src/schedulePost.ts) | Move scheduling/publication to SQL worker/outbox, or retain a transitional worker with an explicit single writer | Idempotency/lease/receipt requirements, not its Firebase API calls |
| [firestore.rules](../firestore.rules), [database.rules.json](../database.rules.json) | No longer govern migrated SQL data; replace with API authorization and optional RLS; keep remaining Firebase domains protected | Policy test cases become API/RLS tests rather than being discarded |
| [storage.rules](../storage.rules) | Retain if Storage stays; otherwise implement private bucket/upload/download policy | File restrictions and ownership requirements |
| [training/page](../src/app/training/page.tsx) | Usually little DB migration needed: handbook remains source-authored unless a CMS is explicitly added | Nearly all content/navigation UI |
| [Attendance/page](../src/app/Attendance/page.tsx) | Still a placeholder until attendance is actually implemented | Presentation only; do not imply Postgres creates missing product features |

A hypothetical backend organization could be `app/api/`, `app/auth/`, `app/services/`, `app/repositories/`, `app/cache/`, `app/events/`, `app/workers/`, and `migrations/`. Those names are a proposal, **not existing paths to open**. Use SQLAlchemy/Alembic or an equivalent disciplined data-access/migration approach; do not create a second ad hoc source of truth in Python globals.

### Measurement, tests, and rollout order

#### What to measure before calling Redis an improvement

For each hot Nexus endpoint/screen, capture:

- Request rate, active viewers and mutations per resource; repeated versus unique query identities.
- p50/p95/p99 end-to-end latency, split into authorization, SQL/read/aggregation, cache GET/SET, serialization and network transfer.
- Database rows/documents examined and returned; bytes delivered; listener count and lifecycle; pool wait time.
- **Useful hit rate:** hits for the right audience/revision, not merely any returned object. Separate L1/client and L2/server metrics.
- Miss reason: cold, expired, evicted, new revision, timeout, invalid schema, explicitly bypassed.
- Cache fill duration, fills coalesced, duplicate fills, payload size, memory/evictions, outbox lag, reconnect/resync count.
- Data age displayed to users and time from a committed write/revocation to refreshed UI.

A simple hypothetical load calculation:

```text
1,000 read requests/second
99% server content-cache hit rate
≈ 10 expensive content loads/second in steady state
+ up to 1,000 small authorization/revision gates/second in the strict design
+ writes, event work, expirations, invalidations and cold-start effects
```

That is **not a Nexus benchmark**. Personalized low-reuse keys may never achieve that hit rate. A Redis outage can turn the ten heavy loads into one thousand unless concurrency/admission control protects SQL. Conversely, materializing a summary and indexing its lookup may already make Redis unnecessary.

Do not tune only the average hit rate. A cache with a high hit rate but wrong permissions, stale results, huge values, or synchronized misses is not a successful production design.

#### Tests the proposed implementation needs

| Test | What it proves |
| --- | --- |
| Same board, different users/roles/organizations | No cross-audience cache response reuse; correct minimal projection |
| Same list, different cursors/filters/order/page size | Complete query identity, no repeated page-one collision |
| Task move while paginating | Defined stale-cursor/snapshot behavior, deterministic tie-break ordering |
| Old reader paused across a writer commit | Stale fill cannot populate the active revision key |
| Membership/role revoked with a warm cache and open stream | Subsequent reads/events are denied and client state is cleared appropriately |
| Commit succeeds, Redis/event worker fails | Business result remains durable; retries/recovery work without duplicate side effects |
| Hundreds of concurrent misses | Bounded SQL concurrency and per-key coalescing; no indefinite lock wait |
| Filler dies or lease expires | Another worker progresses; old worker cannot delete another owner's lease |
| Redis timeout/full/eviction/restart | Correct SQL fallback/backpressure; no loss of task or publication truth |
| Primary unavailable / replica lag | Fail-closed authorization; no accidental stale read-your-writes guarantee |
| Duplicate/out-of-order/missing events | Client revision checks and reconnect resynchronization |
| Login switch/logout with pending fetch and second tab | No late response repopulates the next user's cache |
| Import correction and finalized report replacement | New revision/snapshot invalidates the right summaries, not unrelated domains |
| DTO schema change during rolling deployment | Namespaced key versions, safe misses on old/corrupt payloads |

These are **recommended tests**, not tests executed for the illustrative Python/SQL/Redis snippets.

#### A realistic implementation sequence for Nexus

1. **Current Firebase cleanup first:** correct keys/cursors/TTL ownership; scoped cleanup and error states; remove duplicated listener/remote-state ownership; measure cold-load overfetch. These changes can benefit Nexus even if it never migrates.
2. **Establish a cache-free API contract:** select one domain, preferably boards/tasks, define DTOs and live authorization, add query limits/indexes, and exercise the actual business invariants without Redis.
3. **Design identity and relational migration:** stable ID mapping, one role/invitation authority, normalized tasks/memberships, source revision/import lineage, approved export/backfill validation. Use fictional data for local development; no original credential use is needed.
4. **Pick one writer per migrated domain:** avoid simultaneous independent Firestore and SQL writes. If a transition needs projection copies, use a durable outbox/change stream and reconciliation, not a best-effort dual write from the browser.
5. **Replace reads behind adapters:** reuse UI/components; convert Timestamp/SDK types at boundaries; compare selected outputs in an authorized test environment; retain a rollback plan tied to the write authority.
6. **Add realtime recovery and jobs:** outbox, authorized event channels, idempotent workers, reconnect snapshots, explicit job state.
7. **Cache the proven hot read models:** finalized Evals, Data Progression summaries, board/team analytics and monthly-report snapshots are strong initial candidates. Add short task-page caching only if it beats an indexed SQL read under the actual edit/read ratio.
8. **Run failure/load/security tests, then roll out gradually:** canary, monitor data age and errors, reduce scopes if hits are poor. Do not start with a blanket “cache every GET for ten minutes” decorator.

**Recommendation:** for this codebase, the first-order gains are **less overfetch, one data owner, correct keys, trusted summary read models and reliable invalidation**. Redis is a useful optional shared accelerator once the request path and contracts are right. PostgreSQL would improve transactional modeling of tasks/membership/completions, but it also transfers Firebase's authorization/realtime/operational responsibilities to your backend; caching does not remove that work.

#### Official references for the hypothetical design

These support general API/cache/database behavior, not an executed Nexus deployment or performance claim:

- [TanStack Query important defaults](https://tanstack.com/query/v5/docs/framework/react/guides/important-defaults), [query keys](https://tanstack.com/query/v5/docs/framework/react/guides/query-keys), and [invalidation](https://tanstack.com/query/v5/docs/framework/react/guides/query-invalidation)
- [FastAPI lifespan](https://fastapi.tiangolo.com/advanced/events/)
- [SQLAlchemy asyncio and concurrent-session guidance](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html)
- [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html) and [EXPLAIN](https://www.postgresql.org/docs/current/sql-explain.html)
- [Redis cache-aside](https://redis.io/docs/latest/develop/use-cases/cache-aside/), [async redis-py](https://redis.io/docs/latest/develop/clients/redis-py/async/), [eviction](https://redis.io/docs/latest/develop/reference/eviction/), [Pub/Sub delivery](https://redis.io/docs/latest/develop/pubsub/), and [lock ownership](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/)

