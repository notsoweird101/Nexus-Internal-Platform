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
