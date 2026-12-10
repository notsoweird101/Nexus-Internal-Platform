# Nexus codebase guide — baseline inventory and current repair supplement

[Run locally](../README.md) · [System design](./SYSTEM-DESIGN.md) · [Tradeoffs](./TRADEOFFS.md) · [Repairs](./REPAIRS.md) · [Verification](./VERIFICATION.md)

## Read this first

This guide explains the **actual inspected source**, not a proposed product architecture. Reconciliation date: **1 December 2026 (Asia/Calcutta)**. The original inventory described `d7e15187fecb5711b3b39e5953d4596959efe70b` (**560 baseline tracked files**, including **24 page files** and **9 HTTP route-handler files**). Those are historical inventory counts, not current test or file totals.

**Version boundary:** **baseline** means upstream `d7e1518`; **current repair** means the source reconciled with [REPAIRS](./REPAIRS.md) and [README](../README.md) on this date. The detailed baseline inventory is retained, with changed entries annotated and a [navigable repair supplement](#current-repair-inventory-supplement). Links open the current checkout, not frozen baseline blobs. The removed `src/app/middleware.ts` is recorded as history without a broken file link; its replacement is [src/proxy.ts](../src/proxy.ts).

This inventory explains source responsibilities; runtime results belong to the separate [verification ledger](./VERIFICATION.md). No original live services or exposed credentials were used.

**Caching and PostgreSQL study path:** the [Nexus-specific caching deep dive](./SYSTEM-DESIGN.md#caching-deep-dive-and-a-fastapi-postgresql-alternative) audits the current caches, maps cache candidates and production failure cases, and shows proposed FastAPI/SQL/Redis/React code. Its [migration surface map](./SYSTEM-DESIGN.md#exact-nexus-migration-surfaces) explains which existing modules would change. That backend is a documented alternative, not an implemented directory or migration.

### Current repair at a glance

- **Framework:** Next **16.4.6**, with React/React DOM **18.3.1** retained for inherited UI compatibility. React 18 produces a deprecation warning; React 19 remains a planned migration. Webpack is selected explicitly. Compatible dependency updates have been applied; remaining findings are recorded in VERIFICATION.
- **Local environment:** fictional project `demo-nexus-local`, exact `APP_ORIGIN=http://127.0.0.1:3012`. Auth/Firestore/RTDB/Storage listen on `9095`/`8085`/`9005`/`9195`; UI `4015`, hub `4415`, logging `4515`, Firestore websocket `9155`, all loopback. See [README ports](../README.md#local-ports).
- **Identity:** real Firebase sign-in → server verifies token/email and atomically binds one active invitation to UID → trusted custom claims → encrypted HttpOnly cookie → forced client token refresh before business providers. Cookie TTL and logical expiry are **24 hours**. Client role payloads are ignored.
- **Boundaries:** proxy and client permission gates are UX; live server authorization and Firebase rules enforce data/API access. Permission initialization uses the authoritative session synchronously, without waiting for the directory; missing roles and slow initialization fail closed.
- **Scheduling/data:** both browser publishers are no-ops. The local supervisor invokes the trusted Admin worker once per minute when built. RTDB uses leases/receipts/root CAS with the root adapter fixed to `ref('/')`; Firestore publishes scheduled documents transactionally. New writes are canonical; `FB_` decoding remains for historical content and preserves native Timestamp/SDK objects. Existing encoded records still need migration.
- **Persistence/integrations:** Firestore uses memory cache by default; custom IndexedDB and other browser stores still exist. Named server integrations require explicit opt-in. Raw-token and provider-debug APIs are retired; debug GET and POST both return `410` in current source.
- **Acceptance is scoped:** the combined local-emulator suite and production build pass. Browser workflows, dependency findings and untested production/provider behavior are reported in [VERIFICATION](./VERIFICATION.md); source presence is not proof every inherited feature works.

### The mental model

Late acceptance additions: [global error boundary](../src/app/global-error.tsx), [provider-scoped legacy modal bridge](../src/app/components/LegacyModals.tsx), [Playwright configuration](../playwright.config.ts), [desktop workflows](../tests/e2e/desktop.spec.ts), [mobile smoke checks](../tests/e2e/mobile.spec.ts), [browser helpers](../tests/e2e/helpers.ts), [CI workflow](../.github/workflows/verify.yml), and [local readiness probe](../scripts/wait-local.mjs). These complement the inventory below.

- **One Next.js app, not a collection of independently deployed feature services.** Most feature “services” are browser-imported TypeScript classes/functions using Firebase Web SDK directly.
- **Two databases with different responsibilities.** Firestore holds boards/tasks/teams/new forums/evals; RTDB holds invitations, presence, legacy forums, notifications, and several auxiliary trees. Storage holds bytes, not the document model.
- **Two authentication states.** Firebase client authentication authorizes SDK requests; an Iron Session cookie supplies the application's server/session context. Their identities and lifetimes must agree.
- **Two forum implementations.** `/forums` is the older RTDB system; `/forumshift1` is the newer Firestore system. They are not interchangeable views of the same posts.
- **State management is mixed.** Zustand owns substantial remote data and subscriptions as well as UI state. React Query, custom IndexedDB, Evals context/singleton, legacy Redux, and browser storage also coexist.
- **There is no implemented Redis layer in the reviewed runtime.** The [presentation](../Nexus_POC_Presentation.md) contains aspirational and contradictory claims.
- **Feature labels overstate some functionality.** Attendance is a placeholder; Training is a static handbook; Evals visualizes/imports data rather than running a real evaluation engine.

## Contents

- [Recommended reading order](#recommended-reading-order)
- [Current repair at a glance](#current-repair-at-a-glance)
- [Entry points and dependency direction](#entry-points-and-dependency-direction)
- [Page route map](#page-route-map)
- [HTTP route handlers](#http-route-handlers)
- [Routing pitfalls and non-routes](#routing-pitfalls-and-non-routes)
- [Where to look for a change](#where-to-look-for-a-change)
- [Inventory conventions](#inventory-conventions)
- [Current repair inventory supplement](#current-repair-inventory-supplement)
- [Repository root and Functions](#repository-root-and-functions)
- [Application shell, identity, and shared infrastructure](#application-shell-identity-and-shared-infrastructure)
- [Home and shared components](#home-and-shared-components)
- [Boards](#boards)
- [Teams and Users](#teams-and-users)
- [Legacy forums](#legacy-forums)
- [New forums](#new-forums)
- [Evaluations](#evaluations)
- [Data Progression](#data-progression)
- [Training, Attendance, and reports](#training-attendance-and-reports)
- [Legacy dump, tests, and stories](#legacy-dump-tests-and-stories)
- [Bundled data, public assets, and tracked metadata](#bundled-data-public-assets-and-tracked-metadata)
- [Review and verification limits](#review-and-verification-limits)

## Recommended reading order

| Pass | Read in this order | What to understand before continuing |
| --- | --- | --- |
| 1 — startup | [package.json](../package.json) → [layout](../src/app/layout.tsx) → [server session provider](../src/app/_providers/SessionProvider.tsx) → [ClientLayout](../src/app/ClientLayout.tsx) → [template](../src/app/template.tsx) | Dynamic server shell versus browser providers; why Redux under `dump` still loads |
| 2 — trust | [AuthContext](../src/app/context/AuthContext.tsx) → [session route](../src/app/api/session/route.ts) → [session identity](../src/app/lib/session-identity.ts) → [API guard](../src/app/lib/api-guard.ts) → [proxy](../src/proxy.ts) → [Firestore](../firestore.rules) / [RTDB](../database.rules.json) / [Storage rules](../storage.rules) | UID-to-invitation binding, claims-before-listeners ordering, 24-hour cookie, live authority versus client UX |
| 3 — one end-to-end feature | [boards/page](../src/app/boards/page.tsx) → [useSingleBoard](../src/app/boards/_hooks/useSingleBoard.ts) → [single-board store](../src/app/boards/_stores/single-board-store.ts) → [mutation hooks](../src/app/boards/_queries/single-board-queries.ts) → [board service](../src/app/boards/_services/boardService.ts) → [types](../src/app/boards/_types/board.types.ts) | Query-parameter routing, snapshot-driven state, mutations, completion semantics, cache ownership |
| 4 — cross-module consistency | [Teams/page](../src/app/Teams/page.tsx) → [TeamsSection](../src/app/Users/TeamsSection.tsx) → [TeamDetailView](../src/app/Teams/_components/TeamDetailView.tsx) → [team service](../src/app/Teams/_services/team-service.ts) → [team-task service](../src/app/Teams/_services/team-task-service.ts) | Separate team/board/task writes and best-effort synchronization |
| 5 — old/new comparison | [ForumContext](../src/app/context/ForumContext.tsx) → [legacy composer](../src/app/forums/Components/postModal.tsx) → [new forum page](../src/app/forumshift1/[categoryId]/[forumId]/ForumPage.tsx) → [new queries](../src/app/forumshift1/_queries/useForumPostsQuery.ts) → [canonical-write compatibility helper](../src/app/utils/encryption.ts) → [scheduler](../functions/src/schedulePost.ts) | Different stores and privacy limits; canonical new writes versus historical encoded data; one trusted worker supporting both schemas |
| 6 — analytical data | [EvalContext](../src/app/Evals/_context/EvalContext.tsx) → [Evals data module](../src/app/Evals/_data/index.ts) → [SettingsModal](../src/app/Evals/_components/SettingsModal.tsx) → [Data Progression queries](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts) → [reports](../src/app/report/page.tsx) | Nested-map eval schema, browser aggregation/imports, metric definitions, missing producer pipelines |
| 7 — honest product scope | [training](../src/app/training/page.tsx) → [Attendance](../src/app/Attendance/page.tsx) → [presentation comparison](./SYSTEM-DESIGN.md#presentation-claims-versus-source) | What is a handbook, placeholder, helper, proposal, or actual workflow |
| 8 — design discussion | [Failure and consistency](./SYSTEM-DESIGN.md#failure-concurrency-and-consistency) → [TRADEOFFS](./TRADEOFFS.md) | Why the design is convenient, where it fails, and a realistic improvement path |

## Entry points and dependency direction

```text
Next App Router: src/app/layout.tsx + template.tsx + page/layout/route conventions
  Server: src/proxy.ts cookie gate; live invitation/Auth checks; session and API handlers
  Browser: ClientLayout providers + feature screens
    screens/components -> hooks/stores/query mutations -> Firebase Web SDK services
    some screens -> Firebase SDK directly
    integration UI -> Next route handlers -> external service / Firebase Admin

Separate build/deployment unit: functions/src/index.ts -> schedulePost.ts -> scheduling/*
Local supervisor: scripts/local.mjs -> emulators + fictional seed + Next + minute worker
Legacy module tree: src/dump (partly imported; its page.tsx files are not routes)
Static files: public/* served as URL assets; src/app/json/* are source datasets
```

Feature folders commonly use `_components`, `_hooks`, `_queries`, `_services`, `_stores`, `_types`, and `_utils`. The underscores keep those folders private to routing; they do not create a runtime/server boundary. A file named `service.ts` inside a client import graph still executes in the browser.

There are several parallel abstractions with similar names. Follow **imports from the active page/layout**, not just the most elaborate provider or class in a directory. For example, the main boards layout mounts `_components/BoardsClientProvider`, not the alternate `_providers/BoardsProvider`; Evals uses `EvalProvider`, not a generic all-feature React Query architecture.

## Page route map

Route spelling/case matters. `(auth)` is a route group, omitted from URLs. Bracket names below are dynamic placeholders, not literal URLs. This table inventories source-defined routes; it does not claim browser navigation was tested.

| URL pattern | Entry file | Responsibility / caveat |
| --- | --- | --- |
| `/` | [page.tsx](../src/app/page.tsx) | Renders login when unauthenticated; authenticated navigation is delegated to AuthGuard |
| `/login` | [(auth)/login/page.tsx](../src/app/(auth)/login/page.tsx) | Real emulator account buttons in local mode; Google sign-in in live mode; decorative windows are not business features |
| `/home` | [home/page.tsx](../src/app/home/page.tsx) | Session-personalized dashboard, task summary, older admin posts, Evals overview, monthly metrics and clock-session read |
| `/debug-session` | [debug-session/page.tsx](../src/app/debug-session/page.tsx) | Retired diagnostic; the proxy returns 404 and the page no longer exposes session/cookie details. |
| `/boards` | [boards/page.tsx](../src/app/boards/page.tsx) | Board/task dashboard; `boardId` or `board_id` selects board; `taskId` or `task_id` opens task |
| `/boards/[id]` | [redirect page](../src/app/boards/[id]/page.tsx) | **Repair addition:** redirects to `/boards?boardId=<encoded id>`, reusing the implemented provider tree |
| `/boards/[id]/analytics` | [analytics/page.tsx](../src/app/boards/[id]/analytics/page.tsx) | Board analytics, separate SingleBoardProvider and permission UI |
| `/Teams` | [Teams/page.tsx](../src/app/Teams/page.tsx) | Listing; `Teams_id` selects team, `Task_id` selects task |
| `/Teams/TeamsAllocation` | [TeamsAllocation/page.tsx](../src/app/Teams/TeamsAllocation/page.tsx) | Team task allocation dashboard |
| `/Teams/[teamId]` | [[teamId]/page.tsx](../src/app/Teams/[teamId]/page.tsx) | Older path-based detail implementation; different UI from query-param detail |
| `/Users` | [Users/page.tsx](../src/app/Users/page.tsx) | Invitation directory, bulk import, role changes, deletion, exports; client permission wrappers |
| `/forums` | [forums/page.tsx](../src/app/forums/page.tsx) | Older RTDB category/forum landing |
| `/forums/[category]/[forumId]` | [forum page](../src/app/forums/[category]/[forumId]/page.tsx) | Older post list, local filter/sort, RTDB listeners/cache |
| `/forums/[category]/[forumId]/[PostId]` | [post page](../src/app/forums/[category]/[forumId]/[PostId]/page.tsx) | Older rich post, replies, likes/views, mentions/reports; optional reply query target |
| `/forumshift1` | [forumshift1/page.tsx](../src/app/forumshift1/page.tsx) | New Firestore categories/forums; `category_id` + `forum_id` select a forum, optional `post_id` selects its post |
| `/forumshift1/[categoryId]/[forumId]` | [forum route wrapper](../src/app/forumshift1/[categoryId]/[forumId]/page.tsx) | Wraps ForumPage; status/privacy/moderation-aware post UI |
| `/forumshift1/[categoryId]/[forumId]/[postId]` | [post route wrapper](../src/app/forumshift1/[categoryId]/[forumId]/[postId]/page.tsx) | Wraps PostDetailView and new comment system |
| `/training` | [training/page.tsx](../src/app/training/page.tsx) | Static handbook; `section` and heading hash select content |
| `/Attendance` | [Attendance/page.tsx](../src/app/Attendance/page.tsx) | Work-in-progress placeholder, not attendance CRUD |
| `/report` | [report/page.tsx](../src/app/report/page.tsx) | Admin/individual monthly metric reports |
| `/Data-Progression` | [Data-Progression/page.tsx](../src/app/Data-Progression/page.tsx) | Dataset distributions; `category`, `feature_id`, `sub_feature_id`, `cycle_id` selectors |
| `/Evals` | [Evals/page.tsx](../src/app/Evals/page.tsx) | Evaluation-type overview |
| `/Evals/compare` | [compare/page.tsx](../src/app/Evals/compare/page.tsx) | Cross-evaluation/cycle comparison |
| `/Evals/[evalType]` | [[evalType]/page.tsx](../src/app/Evals/[evalType]/page.tsx) | Type/category/provider overview; contains some randomized summary indicators |
| `/Evals/[evalType]/[...segments]` | [catch-all page](../src/app/Evals/[evalType]/[...segments]/page.tsx) | Category/provider/tool/feature drill-down based on available nested data |

## HTTP route handlers

These handler files are HTTP endpoints because they export methods from `route.ts`. [api/api.ts](../src/app/api/api.ts) is **not** an HTTP route; it is a legacy browser HTTP client. The table describes **current repair contracts**; see [INTEGRATIONS](./INTEGRATIONS.md) for configuration and limits.

**Baseline versus repair:** baseline token verification was followed by copying caller-supplied roles/app IDs, and several integrations lacked uniform guards. Current session authority comes from a protected invitation plus Firebase Auth, not JSON. Active integration routes use live server authorization, explicit enablement, bounded inputs/provider calls and server-only credentials. This is not permission to call the original services.

| Endpoint | Methods | Source and current behavior |
| --- | --- | --- |
| `/api/session` | `POST`, `GET`, `DELETE` | [route](../src/app/api/session/route.ts): exact-origin login, trusted invitation binding/claims/cookie; live session read; same-origin cookie destruction |
| `/api/session/update` | `POST` | [route](../src/app/api/session/update/route.ts): trusted refresh only; ignores caller role/access changes and retains original logical expiry |
| `/api/sendEmail` | `POST` | [route](../src/app/api/sendEmail/route.ts): active Forum ADMIN, exact Origin, opt-in SMTP; Users UI distinguishes saved invitation from email acceptance |
| `/api/import-metabase` | `POST` | [route](../src/app/api/import-metabase/route.ts): ADMIN-only opt-in, server-configured CSV → validated deterministic `work_sessions` writes; separate from Evals |
| `/api/get-zoho-token` | `GET` | [route](../src/app/api/get-zoho-token/route.ts): permanently retired, constant `410`; no token/config read |
| `/api/create-complete-zoho-employee` | `POST` | [route](../src/app/api/create-complete-zoho-employee/route.ts): ADMIN-only opt-in, server-owned OAuth/region and one validated insert; no caller token/domain |
| `/api/simple-zoho-test` | `POST`, `GET` | [route](../src/app/api/simple-zoho-test/route.ts): permanently retired, constant `410`; GET aliases POST. Alias fix awaits combined-suite rerun. |
| `/api/youtube-metadata` | `GET` | [route](../src/app/api/youtube-metadata/route.ts): active invited user, opt-in, constrained YouTube oEmbed metadata; no fabricated success fallback |
| `/Evals/api/metabase` | `POST`, `GET` | [route](../src/app/Evals/api/metabase/route.ts): ADMIN-only opt-in query/test/informational contracts; SettingsModal now calls this real path |

## Routing pitfalls and non-routes

- **Repaired `/analytics` mismatch:** [Evals routeUtils](../src/app/Evals/_utils/routeUtils.ts), settings and navigation now use `/Evals`; do not infer a separate `/analytics` service or undocumented compatibility rewrite.
- **Repaired `/boards/[id]` gap:** the new [redirect](../src/app/boards/[id]/page.tsx) makes copied path links reach the canonical query-driven board screen. Analytics remains a separate child route.
- **`/teams` versus `/Teams`:** some older team links use lowercase. Do not assume case aliases are provided.
- **Referenced but absent routes:** `/auth/login`, `/register`, `/profile`, `/dashboard`, `/admin/deletion-requests`, and `/chat/...` are mentioned by guards, utilities, notifications, or old UI but not defined by the starting route tree.
- **Replaced request gate:** baseline `src/app/middleware.ts` was misplaced and has been removed. Next 16 discovers [src/proxy.ts](../src/proxy.ts), beside `app`; it unseals the cookie locally, not through a recursive request to its own API. It is not the data authorization boundary.
- **`src/app/404.js` is not the App Router not-found convention:** [not-found.tsx](../src/app/not-found.tsx) is the relevant special file.
- **Layouts are not standalone pages:** category layout directories do not automatically create `/forums/[category]` or `/forumshift1/[categoryId]` pages.
- **`src/dump/search/page.tsx` and `src/dump/leaderboard/page.tsx` are not routes:** they are outside `src/app`.
- Folder plans such as [Attendance/folderconfi](../src/app/Attendance/folderconfi) and [Evals/folder config](../src/app/Evals/folder%20config) describe intended/older structures, not the actual router.

## Where to look for a change

| Desired change | Primary code path | Design concern |
| --- | --- | --- |
| Navigation visibility | [Header](../src/app/components/Header/Header.tsx), [usePermissions](../src/app/hooks/usePermissions.ts), [matrix](../src/app/config/permissions-matrix.ts) | Hiding a link does not authorize its data/API |
| Login/session behavior | [AuthContext](../src/app/context/AuthContext.tsx), [session API](../src/app/api/session/route.ts), [get-session](../src/app/lib/get-session.ts), [providers](../src/app/_providers/SessionClientProvider.tsx) | Server-derived role/invitation mapping and separate Firebase client state |
| Board list/task behavior | [BoardLists](../src/app/boards/[id]/_components/BoardLists.tsx), [BoardList](../src/app/boards/[id]/_components/BoardList.tsx), [useSingleBoard](../src/app/boards/_hooks/useSingleBoard.ts), [boardService](../src/app/boards/_services/boardService.ts) | Listener lifetime, reorder conflicts, completion invariants |
| Team task assignment | [allocation dashboard](../src/app/Teams/_components/TeamAllocationDashboard.tsx), [create modal](../src/app/Teams/_components/CreateTeamTaskModal.tsx), [task service](../src/app/Teams/_services/team-task-service.ts) | Duplicated board/team records and partial updates |
| New forum policy | [forum types/permission generators](../src/app/forumshift1/_types/forums.ts), [query filters](../src/app/forumshift1/_queries/useForumPostsQuery.ts), [moderation service](../src/app/forumshift1/_services/moderationService.ts) | Policy must also be enforced in trusted rules/server code |
| Evaluation import | [SettingsModal](../src/app/Evals/_components/SettingsModal.tsx), [Metabase handler](../src/app/Evals/api/metabase/route.ts), [data module](../src/app/Evals/_data/index.ts) | Repaired route/guard; opt-in provider, nested-map lost updates and metric semantics remain separate concerns |
| Distribution analytics | [queries](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts), [store](../src/app/Data-Progression/_stores/dataProgressionStore.ts), [context](../src/app/Data-Progression/_context/DataProgressionContext.tsx) | Fixed tool key, cycle-aware caching, no employee progress model |
| Training content | [training/page](../src/app/training/page.tsx), [GlobalSearch](../src/app/training/_components/GlobalSearch.tsx), [sidebar](../src/app/training/_components/TrainingSidebar.tsx) | Content/search/sidebar are separately authored; no CMS source of truth |
| Report output | [AdminReport](../src/app/report/AdminReport.tsx), [InHouseUserReport](../src/app/report/InHouseUserReport.tsx), [export menu](../src/app/report/_components/ChartExportMenu.tsx) | All-user payloads, percentile labels, CSV quoting/formula risks |

## Inventory conventions

The long inventory preserves the **starting `d7e1518` file set**, including public assets, legacy tests, zero-byte placeholders and accidentally tracked metadata. Existing targets remain linked; removed files are identified as historical text instead of dead links. Changed responsibilities are annotated. The supplement below covers repair additions, not ignored build output or secrets. This is intentionally detailed, not a claim that every file is active or every source path has passed acceptance.

- **Active path:** imported from a conventional page/layout/route or a dependency of one, based on static inspection.
- **Alternate / legacy / candidate unmounted:** no normal route caller found, or a parallel implementation remains. Static searches are evidence of wiring, not a guarantee that a file can safely be deleted.
- **Definition / data / asset:** schema, fixture, stylesheet, declaration, or binary; not an executable workflow merely because it is tracked.
- Empty placeholders and commented-out experiments are explicitly noted where important.

## Current repair inventory supplement

### Local environment and supervision

| File | Purpose / boundary |
| --- | --- |
| [.env.local.example](../.env.local.example), [.env.example](../.env.example) | Separate fictional emulator and operator-owned live templates; exact `APP_ORIGIN`, public Firebase settings versus server secrets; integration-off defaults |
| [.firebaserc](../.firebaserc), [firebase.json](../firebase.json) | Demo project alias and loopback services; all three rules files are wired, including Storage |
| [.gitignore](../.gitignore), [.eslintrc.json](../.eslintrc.json) | Ignore policy for credentials/builds/emulator artifacts; lint configuration, not proof lint passed |
| [scripts/local-env.mjs](../scripts/local-env.mjs) | Create `.env.local` only if absent with a random secret; reject non-demo/mismatched endpoints and enabled integrations |
| [scripts/seed-local.mjs](../scripts/seed-local.mjs) | Create-if-missing fictional Auth accounts, invitations, board/tasks/team, both forum schemas and example Evals; preserve existing local records |
| [scripts/local.mjs](../scripts/local.mjs) | Check ports without killing other processes; start/import emulators, seed, start Next, invoke built worker once per minute without overlap, export on graceful shutdown; production mode needs an existing build |
| [scripts/test-emulators.mjs](../scripts/test-emulators.mjs) | Load guarded local environment and opt into real rules/runtime suites sequentially; does not start the app/emulators |

Ignored `.env.local`, `.nexus/emulator-data/`, dependency/build output and test artifacts are not portable source inventory. The [README](../README.md#quick-start) owns setup commands. A normal Next-only start does not seed or run the emulators/worker.

### Server helpers and repaired entry points

| File | Purpose / boundary |
| --- | --- |
| [src/proxy.ts](../src/proxy.ts) | Next 16 early cookie gate; API paths bypass redirects and authorize themselves |
| [boards/[id]/page.tsx](../src/app/boards/[id]/page.tsx) | Await Next route params and redirect to the existing `/boards?boardId=...` implementation |
| [lib/auth-policy.ts](../src/app/lib/auth-policy.ts) | Pure canonical role, active invitation, application-ID and exact-origin predicates; shared with tests/client role normalization |
| [lib/session-identity.ts](../src/app/lib/session-identity.ts) | **Server-only** verified token/email, unique invitation lookup, transactional UID binding, custom claims, live refresh/disable checks |
| [lib/api-guard.ts](../src/app/lib/api-guard.ts) | **Server-only** session/live invitation authorization and mutation-origin enforcement |
| [lib/integration-runtime.ts](../src/app/lib/integration-runtime.ts) | **Server-only** opt-in/config/input/response bounds, timeouts and safe errors |
| [lib/integration-metabase.ts](../src/app/lib/integration-metabase.ts) | **Server-only** configured question queries, CSV validation and deterministic work-session import |
| [lib/firebase-admin.ts](../src/app/lib/firebase-admin.ts), [lib/get-session.ts](../src/app/lib/get-session.ts), [lib/session-config.ts](../src/app/lib/session-config.ts), [lib/zoho-auth.ts](../src/app/lib/zoho-auth.ts) | Existing paths substantially repaired: isolated Admin setup, live session authority, aligned 24-hour lifetime, server-owned OAuth/employee adapter |
| [storage.rules](../storage.rules) | New upload layout/type/size and ownership policy; explicit `resource == null` create guards; not private download-token delivery |

### Trusted worker implementation

| File | Purpose |
| --- | --- |
| [functions/src/runSchedulingLocal.ts](../functions/src/runSchedulingLocal.ts) | One guarded Admin-SDK pass, selectable store/lease cleanup, timeout and resource disposal |
| [scheduling/localEnvironment.ts](../functions/src/scheduling/localEnvironment.ts) | Validate `demo-` project, loopback endpoints, namespace, options and absence of credential-file configuration before I/O |
| [scheduling/adminStores.ts](../functions/src/scheduling/adminStores.ts) | Native Admin adapters; translate empty root sentinel to `ref('/')` |
| [scheduling/common.ts](../functions/src/scheduling/common.ts) | Strict zoned-ISO parsing, canonical hashing, run summaries and root transaction patching |
| [scheduling/rtdb.ts](../functions/src/scheduling/rtdb.ts) | Claims/leases, fenced root CAS, deterministic output and durable receipts, retry/backoff, non-destructive lease recovery |
| [scheduling/firestore.ts](../functions/src/scheduling/firestore.ts) | Page scheduled IDs and transactionally publish native-Timestamp documents in place |
| [scheduling/run.ts](../functions/src/scheduling/run.ts) | Independent store execution, summaries and partial-failure reporting |

The existing [Functions exports](../functions/src/index.ts) and [schedule handlers](../functions/src/schedulePost.ts) remain the deployment entry. Both retained browser checker files are now no-op compatibility components, not alternate worker owners. Read [SCHEDULING](./SCHEDULING.md) before interpreting idempotency as an exactly-once or deadline guarantee.

### Repair test inventory — presence is not a pass

| File | Scope |
| --- | --- |
| [tests/auth-policy.test.ts](../tests/auth-policy.test.ts) | Pure invitation/role/origin checks and canonical writer/backward decoder behavior |
| [tests/integrations.test.ts](../tests/integrations.test.ts) | Actual route/helper code in a controlled VM with fixture session/Admin/provider transports; no live enterprise calls |
| [tests/database-rules.test.mjs](../tests/database-rules.test.mjs) | Offline expressions/static guardrails plus opt-in real rules transport with mock emulator claims; newly added scheduler-lease/receipt denial case awaits execution |
| [tests/runtime-emulator.test.mjs](../tests/runtime-emulator.test.mjs) | Real Auth → Next cookie/claims → SDK rules and RTDB/Firestore worker transport with fictional fixtures |
| [scheduling.rtdb.test.cjs](../functions/test/scheduling.rtdb.test.cjs), [scheduling.firestore.test.cjs](../functions/test/scheduling.firestore.test.cjs) | Injected-clock transactional worker tests, retries/races/failure retention and schema boundaries |
| [scheduling.runtime.test.cjs](../functions/test/scheduling.runtime.test.cjs) | Handler/adapter/environment guards, including native root-path regression |
| [support/fakes.cjs](../functions/test/support/fakes.cjs), [support/offline-only.cjs](../functions/test/support/offline-only.cjs) | Transactional in-memory fixtures and network-blocking preload for the worker suite |

Do not count legacy Jest files as execution or sum overlapping suites as unique cases. [VERIFICATION](./VERIFICATION.md) owns exact current totals, the dependency audit, production build and browser acceptance.

## Repository root and Functions

### Root files

| File | Responsibility |
| --- | --- |
| [package.json](../package.json) | Baseline Next 14/React 18 manifest, now repaired for Next 16.4.6 with React 18 retained, explicit Webpack and local/test/worker scripts; no Redis dependency |
| [package-lock.json](../package-lock.json) | Resolved app dependency graph; not a second application manifest |
| [next.config.js](../next.config.js) | Remote image allowlist and webpack Node-module fallbacks; no baseline route aliases |
| [next-env.d.ts](../next-env.d.ts) | Next-generated ambient type references |
| [tsconfig.json](../tsconfig.json) | `@/* → src/*`, non-strict typing, no emit; excludes tests, Functions, and dump as root inputs (imported files can still participate) |
| [tsconfig.tsbuildinfo](../tsconfig.tsbuildinfo) | Tracked incremental compiler metadata, not hand-authored domain source |
| [tailwind.config.js](../tailwind.config.js) | Utility styling scan/theme configuration |
| [postcss.config.js](../postcss.config.js) | CSS processing plugins |
| [firebase.json](../firebase.json) | Current Firestore/RTDB/Storage rules, loopback emulator ports and Functions source wiring; deployment is not implied |
| [firestore.rules](../firestore.rules) | Repaired claim/membership/immutable-provenance policy; remaining privacy/schema limits in DATABASE-SECURITY |
| [firestore.indexes.json](../firestore.indexes.json) | Declared composite indexes, not proof of remote deployment |
| [database.rules.json](../database.rules.json) | Repaired invitation authority, live-admin/self-field boundaries, scheduler reserved fields and default-deny unknown roots |
| [rtdb-seed.json](../rtdb-seed.json) | Baseline invitation seed has been replaced by a small fictional example; the full create-if-missing sandbox uses scripts/seed-local.mjs |
| [Nexus_POC_Presentation.md](../Nexus_POC_Presentation.md) | Product presentation, including aspirational/inaccurate architecture claims |
| [.DS_Store](../.DS_Store) | Tracked macOS metadata, no application responsibility |

### `functions/`

A separate Node 22-targeted TypeScript package, not part of the Next build. The baseline Web/Admin SDK mismatch is repaired. The [supplement](#trusted-worker-implementation) maps its new implementation; [VERIFICATION](./VERIFICATION.md) distinguishes offline and real local transport evidence from unperformed cloud deployment.

- [src/index.ts](../functions/src/index.ts) — re-exports the two scheduled functions.
- [src/schedulePost.ts](../functions/src/schedulePost.ts) — lazy Admin-backed minute publisher for both stores and daily expired-lease recovery, not age-based queue deletion.
- [package.json](../functions/package.json), [package-lock.json](../functions/package-lock.json) — function build/emulator/deploy scripts and dependency graph.
- [tsconfig.json](../functions/tsconfig.json) — separate compiler configuration.
- [cors.json](../functions/cors.json) — CORS configuration artifact; its existence does not prove an applied Storage policy.
- [.gitignore](../functions/.gitignore), [.DS_Store](../functions/.DS_Store) — package exclusions and tracked OS metadata.

## Application shell, identity, and shared infrastructure

### `src/` and `src/app/`

- [src/microlink-react.d.ts](../src/microlink-react.d.ts) — ambient declarations for a Microlink React interface; active preview extraction uses HTTP in its own service.
- [layout.tsx](../src/app/layout.tsx) — root metadata, CSS/font imports, forced-dynamic server/session wrapper.
- [ClientLayout.tsx](../src/app/ClientLayout.tsx) — global client provider composition and persistent Header.
- [template.tsx](../src/app/template.tsx) — provider-independent pass-through, also safe on standalone error routes. Legacy modal mounts moved into [LegacyModals](../src/app/components/LegacyModals.tsx) within ClientLayout's providers; obsolete storage-cookie expiry checks were removed.
- [page.tsx](../src/app/page.tsx) — root login/session routing behavior.
- [not-found.tsx](../src/app/not-found.tsx), [404.js](../src/app/404.js) — real App Router not-found UI and legacy alternative.
- `src/app/middleware.ts` — **removed baseline file**; [src/proxy.ts](../src/proxy.ts) is the discoverable Next 16 replacement.
- [favicon.ico](../src/app/favicon.ico) — icon asset.
- [styles/globals.css](../src/app/styles/globals.css), [styles/Thread.css](../src/app/styles/Thread.css) — global appearance, scrolling, and legacy thread styling.
- [debug-session/page.tsx](../src/app/debug-session/page.tsx) — retired diagnostic; returns no session/cookie output.

### `(auth)/login/`

- [page.tsx](../src/app/(auth)/login/page.tsx) — emulator account buttons locally, Google login in live mode; both use the real session exchange.
- [layout.tsx](../src/app/(auth)/login/layout.tsx) — login metadata/wrapper.
- [page.css](../src/app/(auth)/login/page.css) — login styles.
- [floatingWindows.tsx](../src/app/(auth)/login/floatingWindows.tsx) — decorative animated example windows; not real document/calendar/chat features.

### Providers, contexts, library, and types

| Files | Responsibility |
| --- | --- |
| [_providers/SessionProvider.tsx](../src/app/_providers/SessionProvider.tsx) | Server cookie read and session serialization |
| [_providers/SessionClientProvider.tsx](../src/app/_providers/SessionClientProvider.tsx) | Client session context, refresh guards, event synchronization |
| [_providers/GlobalProviders.tsx](../src/app/_providers/GlobalProviders.tsx) | Synchronous session-derived RBAC initialization before asynchronous directory/presence work; directory changes request trusted refresh, never set authority |
| [context/AuthContext.tsx](../src/app/context/AuthContext.tsx) | Firebase login/logout, server session exchange, forced claims refresh before providers, application cache clearing; no browser invitation scan at login |
| [context/LoadingContext.tsx](../src/app/context/LoadingContext.tsx) | Shared auth/route loading flags |
| [context/ForumContext.tsx](../src/app/context/ForumContext.tsx) | Older RTDB forum catalog/count cache, mounted globally |
| [lib/firebase-admin.ts](../src/app/lib/firebase-admin.ts) | Server Firebase Admin initialization |
| [lib/get-session.ts](../src/app/lib/get-session.ts) | Unseal cookie and revalidate invitation/Auth account; fail closed on expiry/error |
| [lib/session-config.ts](../src/app/lib/session-config.ts) | Cookie options, session shape, default state |
| [lib/zoho-auth.ts](../src/app/lib/zoho-auth.ts) | Repaired server-only OAuth/employee adapter used by the guarded employee API; no browser token handoff |
| [types/user.types.ts](../src/app/types/user.types.ts) | Invitation, profile, presence, and user-role structures |
| [types/rbac.types.ts](../src/app/types/rbac.types.ts) | Permission flags, action/section types, RBAC state |
| [config/permissions-matrix.ts](../src/app/config/permissions-matrix.ts) | Role normalization, client permission matrix and hierarchy |
| [stores/rbac-store.ts](../src/app/stores/rbac-store.ts) | Persisted role/permission state and permission selectors |
| [stores/user-data-store.ts](../src/app/stores/user-data-store.ts) | Whole-directory and presence subscriptions; transformed profile cache |

### Global hooks and utilities

- [hooks/usePermissions.ts](../src/app/hooks/usePermissions.ts) — bundled permission/identity selectors used throughout UI.
- [hooks/useGlobalUserData.ts](../src/app/hooks/useGlobalUserData.ts) — shared user store access and initialization.
- [hooks/useFirebaseData.ts](../src/app/hooks/useFirebaseData.ts) — generic cached Firebase subscription helper.
- [hooks/useRecentAdminPosts.ts](../src/app/hooks/useRecentAdminPosts.ts) — older RTDB posts selected for home summary.
- [hooks/useAuth.ts](../src/app/hooks/useAuth.ts) — alternate auth adapter and legacy browser-storage user-ID helper.
- [hooks/useSessionSync.ts](../src/app/hooks/useSessionSync.ts) — commented-out session-sync experiment, not a mounted live hook.
- [hooks/useLenis.ts](../src/app/hooks/useLenis.ts) — smooth-scroll/container integration and cleanup.
- [utils/init-firebase.ts](../src/app/utils/init-firebase.ts) — environment-only Web SDK setup and isolated emulator connections; Firestore memory cache is the default, persistence helper returns false.
- [utils/cacheManager.ts](../src/app/utils/cacheManager.ts) — custom IndexedDB TTL cache, batch/prefix invalidation.
- [utils/encryption.ts](../src/app/utils/encryption.ts) — retained export names now pass new writes through unchanged; legacy `FB_` reader preserves Timestamp/Date/File/SDK prototypes. **Not content encryption or a stored-data migration.**
- [utils/permission-helpers.ts](../src/app/utils/permission-helpers.ts) — additional permission filtering/validation helpers.
- [utils/logger.ts](../src/app/utils/logger.ts) — environment-aware logging wrapper; many other modules also log directly.
- [utils/util.ts](../src/app/utils/util.ts) — shared formatting/general helpers.
- [utils/redirectToPortalB.ts](../src/app/utils/redirectToPortalB.ts) — external custom-token portal handoff helper and older commented variants; no current caller found.

### `src/app/api/`

All handler responsibilities are in the [HTTP map](#http-route-handlers). Complete file list:

[api.ts](../src/app/api/api.ts), [session/route.ts](../src/app/api/session/route.ts), [session/update/route.ts](../src/app/api/session/update/route.ts), [sendEmail/route.ts](../src/app/api/sendEmail/route.ts), [import-metabase/route.ts](../src/app/api/import-metabase/route.ts), [get-zoho-token/route.ts](../src/app/api/get-zoho-token/route.ts), [create-complete-zoho-employee/route.ts](../src/app/api/create-complete-zoho-employee/route.ts), [simple-zoho-test/route.ts](../src/app/api/simple-zoho-test/route.ts), [youtube-metadata/route.ts](../src/app/api/youtube-metadata/route.ts).

`api.ts` is the legacy external forum HTTP client (token in localStorage, users/threads/comments/votes/leaderboards). Do not confuse it with the Firebase feature services or current application session authority.

## Home and shared components

### `src/app/home/`

[page.tsx](../src/app/home/page.tsx) assembles dashboard data; [layout.tsx](../src/app/home/layout.tsx) adds the Query/Evals wrappers; [QueryProvider.tsx](../src/app/home/QueryProvider.tsx) owns home Query defaults; [loading.tsx](../src/app/home/loading.tsx) is the route skeleton.

### `src/app/components/` — shell and general UI

| Files | Responsibility |
| --- | --- |
| [AuthGuard.tsx](../src/app/components/AuthGuard.tsx), [ProtectedRoute.tsx](../src/app/components/ProtectedRoute.tsx), [PermissionGate.tsx](../src/app/components/PermissionGate.tsx) | Browser auth/section/action visibility controls, not trusted API enforcement |
| [Header/Header.tsx](../src/app/components/Header/Header.tsx), [Header/Header.test.tsx](../src/app/components/Header/Header.test.tsx) | Main nav/profile/notifications/logout and retained test source |
| [PersistentHeaderWrapper.tsx](../src/app/components/PersistentHeaderWrapper.tsx) | Alternate persistent Header wrapper |
| [GlobalUserAvatar.tsx](../src/app/components/GlobalUserAvatar.tsx) | Shared profile/presence display and user detail UI |
| [Loading/Loading.tsx](../src/app/components/Loading/Loading.tsx), [PostSkeletonLoader.tsx](../src/app/components/PostSkeletonLoader.tsx) | Global loading and post placeholders |
| [DeleteConfirmationModal.tsx](../src/app/components/DeleteConfirmationModal.tsx), [ReportDialog.tsx](../src/app/components/ReportDialog.tsx) | Confirmation/report forms |
| [ForumSIdebar/forumSidebar.tsx](../src/app/components/ForumSIdebar/forumSidebar.tsx) | Older forum navigation/catalog state; unusual folder capitalization is literal |
| [CTAButton/ctaButton.tsx](../src/app/components/CTAButton/ctaButton.tsx), [CustomDropdown/customDropdown.tsx](../src/app/components/CustomDropdown/customDropdown.tsx), [FilterDropdown/filterdropdown.tsx](../src/app/components/FilterDropdown/filterdropdown.tsx), [commentFilterDropdown/commentFilterDropdown.tsx](../src/app/components/commentFilterDropdown/commentFilterDropdown.tsx) | Reusable action/dropdown/filter UI |
| [Footer/Footer.tsx](../src/app/components/Footer/Footer.tsx), [Form/FormInput.tsx](../src/app/components/Form/FormInput.tsx), [TooltipPortal/tooltipPortal.tsx](../src/app/components/TooltipPortal/tooltipPortal.tsx) | Footer, input, portal tooltip helpers |
| [FloatingPostButton.tsx](../src/app/components/FloatingPostButton.tsx), [taskModal/modal.tsx](../src/app/components/taskModal/modal.tsx) | Alternate/older action and task modal UI |
| [dynamicHomepage.tsx](../src/app/components/dynamicHomepage.tsx) | Alternate dashboard implementation; not the `/home` entry |
| [UploadFeaturesComponent.tsx](../src/app/components/UploadFeaturesComponent.tsx), [uploadtools.tsx](../src/app/components/uploadtools.tsx) | Bundled subfeature datasets with Firestore batch-upload buttons; both write subfeaturewise despite their names; no active route caller found |

### Shared component subdirectories

- `Navigation/`: [NavBottom.tsx](../src/app/components/Navigation/NavBottom.tsx), [NavButton.tsx](../src/app/components/Navigation/NavButton.tsx), [NavHeader.tsx](../src/app/components/Navigation/NavHeader.tsx), [NavLink.tsx](../src/app/components/Navigation/NavLink.tsx), [NavLinks.tsx](../src/app/components/Navigation/NavLinks.tsx) — retained older navigation primitives, separate from the current Header.
- `Profile/`: [ListOfProfileWithScore.tsx](../src/app/components/Profile/ListOfProfileWithScore.tsx), [Profile.tsx](../src/app/components/Profile/Profile.tsx), [ProfileWIthScore.tsx](../src/app/components/Profile/ProfileWIthScore.tsx) — older profile/score display.
- `ServerIcon/`: [ServerIcon.tsx](../src/app/components/ServerIcon/ServerIcon.tsx) — older server-icon/menu component; not evidence of implemented chat routes.
- `SkeletonLoader/`: [ChannelListSkeletonLoader.tsx](../src/app/components/SkeletonLoader/ChannelListSkeletonLoader.tsx), [ChatSkeletonLoader.tsx](../src/app/components/SkeletonLoader/ChatSkeletonLoader.tsx), [SkeletonLoader.tsx](../src/app/components/SkeletonLoader/SkeletonLoader.tsx) — placeholder rendering.
- `ui/`: [Badge.tsx](../src/app/components/ui/Badge.tsx), [Button.tsx](../src/app/components/ui/Button.tsx), [Card.tsx](../src/app/components/ui/Card.tsx), [Input.tsx](../src/app/components/ui/Input.tsx), [Modal.tsx](../src/app/components/ui/Modal.tsx) — general styled primitives; several parallel copies exist under Attendance.
- `Thread/`: [ListOfComments.tsx](../src/app/components/Thread/ListOfComments.tsx), [ListOfThread.tsx](../src/app/components/Thread/ListOfThread.tsx), [StartCommentModal.tsx](../src/app/components/Thread/StartCommentModal.tsx), [StartThread.tsx](../src/app/components/Thread/StartThread.tsx), [StartThreadModal.tsx](../src/app/components/Thread/StartThreadModal.tsx), [ThreadButton.tsx](../src/app/components/Thread/ThreadButton.tsx), [ThreadComment.tsx](../src/app/components/Thread/ThreadComment.tsx), [ThreadItem.tsx](../src/app/components/Thread/ThreadItem.tsx), [ThreadLink.tsx](../src/app/components/Thread/ThreadLink.tsx) — older Redux/external-forum UI; template still mounts the two start modals.

## Boards

### Entry, providers, and state ownership — `src/app/boards/`

- [page.tsx](../src/app/boards/page.tsx) — dashboard and query-param-selected board/task view.
- [layout.tsx](../src/app/boards/layout.tsx), [BoardsClientLayout.tsx](../src/app/boards/BoardsClientLayout.tsx) — metadata, sidebar, primary provider.
- [[id]/analytics/page.tsx](../src/app/boards/[id]/analytics/page.tsx) — actual path-based board analytics route.
- [_components/BoardsClientProvider.tsx](../src/app/boards/_components/BoardsClientProvider.tsx) — **main mounted** Query provider.
- [_providers/SingleBoardProvider.tsx](../src/app/boards/_providers/SingleBoardProvider.tsx) — analytics-route Query/error boundary wrapper.
- [_providers/BoardsProvider.tsx](../src/app/boards/_providers/BoardsProvider.tsx), [_providers/QueryProvider.tsx](../src/app/boards/_providers/QueryProvider.tsx) — alternate provider compositions/cache warmer; not mounted by the current boards layout.
- [_stores/boards-store.ts](../src/app/boards/_stores/boards-store.ts) — membership board list, cache initialization/listener, selection.
- [_stores/single-board-store.ts](../src/app/boards/_stores/single-board-store.ts) — selected board/lists/tasks, per-list subscriptions, readiness and pagination state.
- [_stores/tasksStore.ts](../src/app/boards/_stores/tasksStore.ts) — cross-board assigned/all-task aggregations, cache/listener state.

### Service, query, type, and utility files

| Files | Responsibility |
| --- | --- |
| [_services/boardService.ts](../src/app/boards/_services/boardService.ts) | Main browser Firestore/Storage service: CRUD, moves, completion, membership, comments, task mirror, subscriptions and custom-cache integration |
| [_services/boardAnalyticsService.ts](../src/app/boards/_services/boardAnalyticsService.ts) | Fetch board/lists/timeframe/all tasks and compute analytical summaries |
| [_services/linkPreviewService.ts](../src/app/boards/_services/linkPreviewService.ts) | Microlink extraction, browser rate counter, RTDB preview cache, copied Storage assets |
| [_services/taskService.ts](../src/app/boards/_services/taskService.ts) | Alternate task/file/preview helper; notification functions are placeholders, no active caller found |
| [_services/evalService.ts](../src/app/boards/_services/evalService.ts), [_services/userService.ts](../src/app/boards/_services/userService.ts) | Alternate evaluation-config and user-lookup services |
| [_queries/boards-queries.ts](../src/app/boards/_queries/boards-queries.ts) | Board query definitions and optimistic create/update/delete/archive mutation hooks |
| [_queries/single-board-queries.ts](../src/app/boards/_queries/single-board-queries.ts) | Board/list/task/comment queries and mutations, invalidation/prefetch helpers |
| [_queries/eval-queries.ts](../src/app/boards/_queries/eval-queries.ts) | Empty placeholder |
| [_types/board.types.ts](../src/app/boards/_types/board.types.ts) | Board/list/task/comment/attachment/evaluation types, errors, defaults and conversion helpers |
| [_types/infrastructure.types.ts](../src/app/boards/_types/infrastructure.types.ts) | Store/query/mutation/cache infrastructure interfaces |
| [_types/user.types.ts](../src/app/boards/_types/user.types.ts), [_types/index.ts](../src/app/boards/_types/index.ts) | Board-specific user shape and type barrel |
| [_utils/cache-keys.ts](../src/app/boards/_utils/cache-keys.ts), [_utils/board-cache-keys.ts](../src/app/boards/_utils/board-cache-keys.ts) | Parallel cache/query key factories; follow each caller's actual import |
| [_utils/query-client.ts](../src/app/boards/_utils/query-client.ts) | Alternate Query client defaults, IndexedDB adapter, timing/persistence/warming utilities; used by analytics SingleBoardProvider |
| [_utils/timestampUtils.ts](../src/app/boards/_utils/timestampUtils.ts) | Date/Timestamp normalization and Firestore preparation |
| [_utils/migrateLinkPreviews.ts](../src/app/boards/_utils/migrateLinkPreviews.ts) | Manual preview migration/refresh utilities; not an automatic migration framework |

### Hooks

- [_hooks/useBoards.ts](../src/app/boards/_hooks/useBoards.ts) — list-store initialization plus mutation/UI interface.
- [_hooks/useSingleBoard.ts](../src/app/boards/_hooks/useSingleBoard.ts) — selected-board orchestration and action facade.
- [_hooks/useUserTasks.ts](../src/app/boards/_hooks/useUserTasks.ts), [_hooks/useAllBoardTasks.ts](../src/app/boards/_hooks/useAllBoardTasks.ts) — task-store aggregation consumers.
- [_hooks/useBoardAnalytics.ts](../src/app/boards/_hooks/useBoardAnalytics.ts) — Query timeframe metrics plus live derived metrics.
- [_hooks/useStableTasks.ts](../src/app/boards/_hooks/useStableTasks.ts), [_hooks/useTaskFiltering.ts](../src/app/boards/_hooks/useTaskFiltering.ts) — stable per-list task selection and permission filtering.
- [_hooks/usePaginatedTasks.ts](../src/app/boards/_hooks/usePaginatedTasks.ts), [_hooks/useViewportTaskLoading.ts](../src/app/boards/_hooks/useViewportTaskLoading.ts) — page/load-more and viewport-triggered UI loading helpers; do not by themselves bound listeners.
- [_hooks/useBoardMetadata.ts](../src/app/boards/_hooks/useBoardMetadata.ts), [_hooks/useLazyBoardLists.ts](../src/app/boards/_hooks/useLazyBoardLists.ts), [_hooks/useLazyBoard.ts](../src/app/boards/_hooks/useLazyBoard.ts) — alternate progressive-loading experiment; claimed timings are comments, not benchmarks.
- [_hooks/useRealTimeSync.ts](../src/app/boards/_hooks/useRealTimeSync.ts) — alternate board Query synchronization/lifecycle implementation.

### Dashboard/sidebar/analytics components — `_components/`

- Navigation/listing: [BoardsSidebar.tsx](../src/app/boards/_components/BoardsSidebar.tsx), [SidebarBoardCard.tsx](../src/app/boards/_components/SidebarBoardCard.tsx), [SidebarTasksSection.tsx](../src/app/boards/_components/SidebarTasksSection.tsx), [BoardCard.tsx](../src/app/boards/_components/BoardCard.tsx), [BoardsSkeleton.tsx](../src/app/boards/_components/BoardsSkeleton.tsx).
- Creation/selection: [CreateBoard.tsx](../src/app/boards/_components/CreateBoard.tsx), [CustomDropdown.tsx](../src/app/boards/_components/CustomDropdown.tsx), [SearchableSelect.tsx](../src/app/boards/_components/SearchableSelect.tsx).
- Analytics presentation: [BoardAnalyticsDashboard.tsx](../src/app/boards/_components/BoardAnalyticsDashboard.tsx), [AnalyticsChart.tsx](../src/app/boards/_components/AnalyticsChart.tsx), [MetricCard.tsx](../src/app/boards/_components/MetricCard.tsx), [ListPerformanceCard.tsx](../src/app/boards/_components/ListPerformanceCard.tsx), [MemberActivityCard.tsx](../src/app/boards/_components/MemberActivityCard.tsx).

### Board detail components — `[id]/_components/`

- Board/list interaction: [BoardHeader.tsx](../src/app/boards/[id]/_components/BoardHeader.tsx), [BoardLists.tsx](../src/app/boards/[id]/_components/BoardLists.tsx), [BoardList.tsx](../src/app/boards/[id]/_components/BoardList.tsx), [CreateListForm.tsx](../src/app/boards/[id]/_components/CreateListForm.tsx), [CreateList.tsx](../src/app/boards/[id]/_components/CreateList.tsx), [EditBoardModal.tsx](../src/app/boards/[id]/_components/EditBoardModal.tsx). `CreateList.tsx` is an older commented/alternative implementation; the form is separate.
- Membership: [AddMembersModal.tsx](../src/app/boards/[id]/_components/AddMembersModal.tsx), [ManageMembersModal.tsx](../src/app/boards/[id]/_components/ManageMembersModal.tsx).
- Task creation/detail/card: [CreateTask.tsx](../src/app/boards/[id]/_components/CreateTask.tsx), [TaskDetailModal.tsx](../src/app/boards/[id]/_components/TaskDetailModal.tsx), [TaskCard.tsx](../src/app/boards/[id]/_components/TaskCard.tsx).
- Comment editing/rendering: [CommentEditor.tsx](../src/app/boards/[id]/_components/CommentEditor.tsx), [TaskCommentSection.tsx](../src/app/boards/[id]/_components/TaskCommentSection.tsx).
- Search/preview maintenance: [GlobalSearchModal.tsx](../src/app/boards/[id]/_components/GlobalSearchModal.tsx), [LinkPreviewMigration.tsx](../src/app/boards/[id]/_components/LinkPreviewMigration.tsx).
- Small presentation/data helpers: [CustomEmojiPicker.tsx](../src/app/boards/[id]/_components/CustomEmojiPicker.tsx), [emojiData.ts](../src/app/boards/[id]/_components/emojiData.ts), [Tooltip.tsx](../src/app/boards/[id]/_components/Tooltip.tsx), [skeletons.tsx](../src/app/boards/[id]/_components/skeletons.tsx).

## Teams and Users

### `src/app/Teams/` — entry and data layer

- Routes/layout: [page.tsx](../src/app/Teams/page.tsx), [layout.tsx](../src/app/Teams/layout.tsx), [TeamsAllocation/page.tsx](../src/app/Teams/TeamsAllocation/page.tsx), [[teamId]/page.tsx](../src/app/Teams/[teamId]/page.tsx).
- [_providers/TeamsQueryProvider.tsx](../src/app/Teams/_providers/TeamsQueryProvider.tsx) — feature Query client and devtools.
- [_services/team-service.ts](../src/app/Teams/_services/team-service.ts) — team/stat CRUD, members, linked board setup/sync, team eval scaffold and mock runner.
- [_services/team-task-service.ts](../src/app/Teams/_services/team-task-service.ts) — tasks/comments/listeners, board-task mirroring and completion.
- [_services/evalService.ts](../src/app/Teams/_services/evalService.ts) — alternate Evals type/category/provider discovery cache.
- [_stores/teams-store.ts](../src/app/Teams/_stores/teams-store.ts) — persisted teams, pagination/search/selection, optimistic member/delete operations, subscriptions.
- [_hooks/useTeams.ts](../src/app/Teams/_hooks/useTeams.ts) — Query CRUD/detail hooks and user-context helpers; some still use legacy browser identity storage.
- [_hooks/useTeamTasks.ts](../src/app/Teams/_hooks/useTeamTasks.ts) — per-team/all-team task subscription hooks.
- [_queries/teamQueries.ts](../src/app/Teams/_queries/teamQueries.ts) — alternate query option/key definitions, overlapping hook configuration.
- [_context/TeamEvalContext.tsx](../src/app/Teams/_context/TeamEvalContext.tsx) — evaluation scaffold context; no mounted provider found in inspected layouts.
- [_types/team.types.ts](../src/app/Teams/_types/team.types.ts) — team/member/stats/task/comment/evaluation shapes and role helpers.
- [_utils/routeUtils.ts](../src/app/Teams/_utils/routeUtils.ts), [_utils/teamUtils.ts](../src/app/Teams/_utils/teamUtils.ts) — alternate route and derived team helpers.

### Teams components — `_components/`

- Primary management/task screens: [TeamDetailView.tsx](../src/app/Teams/_components/TeamDetailView.tsx), [TeamAllocationDashboard.tsx](../src/app/Teams/_components/TeamAllocationDashboard.tsx), [TeamAnalytics.tsx](../src/app/Teams/_components/TeamAnalytics.tsx).
- Create/edit dialogs: [CreateTeamModal.tsx](../src/app/Teams/_components/CreateTeamModal.tsx), [EditTeamModal.tsx](../src/app/Teams/_components/EditTeamModal.tsx), [CreateTeamTaskModal.tsx](../src/app/Teams/_components/CreateTeamTaskModal.tsx), [TeamTaskDetailModal.tsx](../src/app/Teams/_components/TeamTaskDetailModal.tsx).
- Older detail sections: [TeamHeader.tsx](../src/app/Teams/_components/TeamHeader.tsx), [TeamMembersSection.tsx](../src/app/Teams/_components/TeamMembersSection.tsx), [TeamStatsSection.tsx](../src/app/Teams/_components/TeamStatsSection.tsx), [TeamDetailsSection.tsx](../src/app/Teams/_components/TeamDetailsSection.tsx), [TeamDetailsSkeleton.tsx](../src/app/Teams/_components/TeamDetailsSkeleton.tsx).
- Alternate listing components: [TeamsHeader.tsx](../src/app/Teams/_components/TeamsHeader.tsx), [TeamsSearch.tsx](../src/app/Teams/_components/TeamsSearch.tsx), [TeamCard.tsx](../src/app/Teams/_components/TeamCard.tsx), [TeamsLoadingSkeleton.tsx](../src/app/Teams/_components/TeamsLoadingSkeleton.tsx).
- Alternate/scaffold evaluation/task UI: [CreateTeamEvalModal.tsx](../src/app/Teams/_components/CreateTeamEvalModal.tsx), [TeamEvaluationSection.tsx](../src/app/Teams/_components/TeamEvaluationSection.tsx), [TeamTaskModal.tsx](../src/app/Teams/_components/TeamTaskModal.tsx).

### `src/app/Users/`

[page.tsx](../src/app/Users/page.tsx) contains invitation/role CRUD, bulk CSV/JSON processing, email request and export UI; [layout.tsx](../src/app/Users/layout.tsx) wraps the Users section in a client ProtectedRoute; [loading.tsx](../src/app/Users/loading.tsx) is a skeleton; [TeamsSection.tsx](../src/app/Users/TeamsSection.tsx) is the reusable team management list **used by `/Teams`**, despite living under Users.

## Legacy forums

### `src/app/forums/`

This is the **RTDB implementation**, not the data layer of `forumshift1`. Its large page components contain fetching, caching, permission UX, rich text, notifications, and presentation together.

- Routing: [page.tsx](../src/app/forums/page.tsx), [layout.tsx](../src/app/forums/layout.tsx), [loading.tsx](../src/app/forums/loading.tsx), [[category]/layout.tsx](../src/app/forums/[category]/layout.tsx).
- [Forum list page](../src/app/forums/[category]/[forumId]/page.tsx) — initial RTDB post-tree read, custom cache, child listeners, local sorting/filtering, composer.
- [Post detail page](../src/app/forums/[category]/[forumId]/[PostId]/page.tsx) — post/reply editing, views/likes, user mentions, notifications, reports, HTML rendering, and attachment previews. This is one of the largest controllers in the repository.
- [Components/postModal.tsx](../src/app/forums/Components/postModal.tsx) — upload and publish now, or enqueue an older scheduled post.
- [Components/SchedulePost.tsx](../src/app/forums/Components/SchedulePost.tsx) — date/time selection UI; [Components/ScheduledPostsChecker.tsx](../src/app/forums/Components/ScheduledPostsChecker.tsx) — **disabled** former browser publisher, now returns null. The trusted worker owns automatic publication.
- Editor: [RichTextEditor.tsx](../src/app/forums/Components/RichTextEditor/RichTextEditor.tsx), [RichTextEditor.css](../src/app/forums/Components/RichTextEditor/RichTextEditor.css).
- Upload/presentation: [ForumPageSkeleton.tsx](../src/app/forums/Components/Upload/ForumPageSkeleton.tsx), [previewfile.tsx](../src/app/forums/Components/Upload/previewfile.tsx), [uploadfiles.tsx](../src/app/forums/Components/Upload/uploadfiles.tsx). The upload helper retains commented implementation; the composer owns its active upload flow.

Related shared files: [ForumContext](../src/app/context/ForumContext.tsx), [older sidebar](../src/app/components/ForumSIdebar/forumSidebar.tsx), [encoding helper](../src/app/utils/encryption.ts), and [recent-admin-post hook](../src/app/hooks/useRecentAdminPosts.ts). The home dashboard reads this older forum's posts.

## New forums

### Entry and data layer — `src/app/forumshift1/`

- [page.tsx](../src/app/forumshift1/page.tsx) — category/forum landing, or selected forum/post via `category_id`, `forum_id`, and optional `post_id` query parameters.
- [layout.tsx](../src/app/forumshift1/layout.tsx), [loading.tsx](../src/app/forumshift1/loading.tsx), [[categoryId]/layout.tsx](../src/app/forumshift1/[categoryId]/layout.tsx) — Query wrapper, sidebar, loading and nested layout; retained checker mounts now resolve to no-ops.
- [[categoryId]/[forumId]/page.tsx](../src/app/forumshift1/[categoryId]/[forumId]/page.tsx), [ForumPage.tsx](../src/app/forumshift1/[categoryId]/[forumId]/ForumPage.tsx) — path-based wrapper and reusable forum/post-selection controller.
- [[postId]/page.tsx](../src/app/forumshift1/[categoryId]/[forumId]/[postId]/page.tsx), [PostDetailView.tsx](../src/app/forumshift1/[categoryId]/[forumId]/[postId]/PostDetailView.tsx) — post lookup, author/profile lookup, likes/views, comments, and sanitized post rendering.
- [_providers/ForumsProviders.tsx](../src/app/forumshift1/_providers/ForumsProviders.tsx) — feature Query client defaults.
- [_types/forums.ts](../src/app/forumshift1/_types/forums.ts) — categories, embedded forums, access-level/role types, permission generators, and icon names.
- [_types/posts.ts](../src/app/forumshift1/_types/posts.ts) — post, privacy, scheduling, moderation, attachment, filter/sort, and mutation contracts.

| Service file | Responsibility |
| --- | --- |
| [_services/categoriesService.ts](../src/app/forumshift1/_services/categoriesService.ts) | Fetch/subscribe to categories; augment forum post counts and apply browser-side access filtering |
| [_services/categoriesManagementService.ts](../src/app/forumshift1/_services/categoriesManagementService.ts) | Category create/update/delete/order and access-level configuration |
| [_services/forumsManagementService.ts](../src/app/forumshift1/_services/forumsManagementService.ts) | Create/update/delete forum entries inside a category document's `forums` map |
| [_services/forumManagementService.ts](../src/app/forumshift1/_services/forumManagementService.ts) | Higher-level category/forum filtering, permission checks, and bulk operations; singular/plural names are different files |
| [_services/postService.ts](../src/app/forumshift1/_services/postService.ts) | Post CRUD, likes/views, counts, pin/lock, manual scheduling helpers, alternate creation/upload path |
| [_services/commentService.ts](../src/app/forumshift1/_services/commentService.ts) | Top-level comments, replies, likes, and separate post-count updates |
| [_services/moderationService.ts](../src/app/forumshift1/_services/moderationService.ts) | Approve/reject/review and bulk moderation results |
| [_services/forumUserService.ts](../src/app/forumshift1/_services/forumUserService.ts) | App-user/profile lookup adapter used by post/comment UI |

### Queries, hooks, and UI stores

- Snapshot-backed query hooks: [_queries/useCategoriesQuery.ts](../src/app/forumshift1/_queries/useCategoriesQuery.ts), [_queries/useForumQuery.ts](../src/app/forumshift1/_queries/useForumQuery.ts), [_queries/useForumPostsQuery.ts](../src/app/forumshift1/_queries/useForumPostsQuery.ts). They combine initial fetches with explicit listener effects; privacy filtering is not database authorization.
- Management hooks: [_hooks/useCategoriesManagement.ts](../src/app/forumshift1/_hooks/useCategoriesManagement.ts), [_hooks/useForumsManagement.ts](../src/app/forumshift1/_hooks/useForumsManagement.ts), [_hooks/useForumManagement.ts](../src/app/forumshift1/_hooks/useForumManagement.ts).
- Mutation/moderation hooks: [_hooks/usePostOperations.ts](../src/app/forumshift1/_hooks/usePostOperations.ts), [_hooks/useModerationOperations.ts](../src/app/forumshift1/_hooks/useModerationOperations.ts), [_hooks/useBulkOperations.ts](../src/app/forumshift1/_hooks/useBulkOperations.ts).
- [_hooks/useIconSelection.ts](../src/app/forumshift1/_hooks/useIconSelection.ts) — icon-picker selection state.
- [_hooks/useForumPostsQuery.ts](../src/app/forumshift1/_hooks/useForumPostsQuery.ts) — **empty placeholder**, not the real query implementation under `_queries`.
- [_stores/forumUIStore.ts](../src/app/forumshift1/_stores/forumUIStore.ts), [_stores/uiStore.ts](../src/app/forumshift1/_stores/uiStore.ts), [_stores/moderationStore.ts](../src/app/forumshift1/_stores/moderationStore.ts) — overlapping UI/modal/selection and moderation state; inspect imports before choosing a store.

### Components — `_components/`

- Category/forum management: [Forums_section/ForumsContent.tsx](../src/app/forumshift1/_components/Forums_section/ForumsContent.tsx), [CategorySection.tsx](../src/app/forumshift1/_components/Forums_section/CategorySection.tsx), [ForumCard.tsx](../src/app/forumshift1/_components/Forums_section/ForumCard.tsx), [ForumHeader.tsx](../src/app/forumshift1/_components/Forums_section/ForumHeader.tsx), [forumSidebar.tsx](../src/app/forumshift1/_components/Forums_section/forumSidebar.tsx), [CreateCategoryModal.tsx](../src/app/forumshift1/_components/Forums_section/CreateCategoryModal.tsx), [CreateForumModal.tsx](../src/app/forumshift1/_components/Forums_section/CreateForumModal.tsx).
- Main post presentation: [Posts/PostsList.tsx](../src/app/forumshift1/_components/Posts/PostsList.tsx), [Posts/PostCard.tsx](../src/app/forumshift1/_components/Posts/PostCard.tsx), [Posts/PostsFilters.tsx](../src/app/forumshift1/_components/Posts/PostsFilters.tsx), [Posts/EmptyPostsState.tsx](../src/app/forumshift1/_components/Posts/EmptyPostsState.tsx), [Posts/PostStatusBadge.tsx](../src/app/forumshift1/_components/Posts/PostStatusBadge.tsx), [Posts/PrivatePostIndicator.tsx](../src/app/forumshift1/_components/Posts/PrivatePostIndicator.tsx).
- [Posts/postModal.tsx](../src/app/forumshift1/_components/Posts/postModal.tsx) — **active composer**; directly writes Firestore after optional Storage upload rather than delegating creation to `PostService.createPost`.
- Scheduling UI/retired checker: [Posts/SchedulePost.tsx](../src/app/forumshift1/_components/Posts/SchedulePost.tsx), [Posts/ScheduledPostCard.tsx](../src/app/forumshift1/_components/Posts/ScheduledPostCard.tsx), [Posts/ScheduledPostsChecker.tsx](../src/app/forumshift1/_components/Posts/ScheduledPostsChecker.tsx). The checker is a no-op; the Admin Firestore worker now publishes canonical `scheduled` documents in place.
- Moderation: [ModerationModal.tsx](../src/app/forumshift1/_components/ModerationModal.tsx), [Posts/ModerationPostCard.tsx](../src/app/forumshift1/_components/Posts/ModerationPostCard.tsx), [Posts/BulkModerationActions.tsx](../src/app/forumshift1/_components/Posts/BulkModerationActions.tsx).
- Comments: [Comments/CommentInput.tsx](../src/app/forumshift1/_components/Comments/CommentInput.tsx), [Comments/CommentCard.tsx](../src/app/forumshift1/_components/Comments/CommentCard.tsx), [Comments/CommentsSection.tsx](../src/app/forumshift1/_components/Comments/CommentsSection.tsx). The section uses explicit fetching/refetches, not a general live-comment subscription.
- Rich editor: [RichTextEditor/RichTextEditor.tsx](../src/app/forumshift1/_components/RichTextEditor/RichTextEditor.tsx), [RichTextEditor/RichTextEditor.css](../src/app/forumshift1/_components/RichTextEditor/RichTextEditor.css).
- Upload/preview: [Upload/ForumPageSkeleton.tsx](../src/app/forumshift1/_components/Upload/ForumPageSkeleton.tsx), [Upload/previewfile.tsx](../src/app/forumshift1/_components/Upload/previewfile.tsx), [Upload/uploadfiles.tsx](../src/app/forumshift1/_components/Upload/uploadfiles.tsx).
- Smaller UI primitives: [AnimatedPlaceholderInput.tsx](../src/app/forumshift1/_components/AnimatedPlaceholderInput.tsx), [CreateFab.tsx](../src/app/forumshift1/_components/CreateFab.tsx), [CustomDropdown.tsx](../src/app/forumshift1/_components/CustomDropdown.tsx), [IconPicker.tsx](../src/app/forumshift1/_components/IconPicker.tsx), [IconRenderer.tsx](../src/app/forumshift1/_components/IconRenderer.tsx), [Portal.tsx](../src/app/forumshift1/_components/Portal.tsx), [SkeletonLoading.tsx](../src/app/forumshift1/_components/SkeletonLoading.tsx).

## Evaluations

### Routes, state, and data — `src/app/Evals/`

The UI displays/imports stored evaluation results. It is not an evaluator that executes model/tool tests. Older filenames/comments call this module “analytics”; repaired route builders and settings calls use `/Evals`.

- [layout.tsx](../src/app/Evals/layout.tsx), [AnalyticsClientLayout.tsx](../src/app/Evals/AnalyticsClientLayout.tsx) — server metadata and persistent client sidebar/provider shell.
- [page.tsx](../src/app/Evals/page.tsx), [[evalType]/page.tsx](../src/app/Evals/[evalType]/page.tsx), [[evalType]/[...segments]/page.tsx](../src/app/Evals/[evalType]/[...segments]/page.tsx), [compare/page.tsx](../src/app/Evals/compare/page.tsx) — overview/type/drill-down/comparison routes.
- [_context/EvalContext.tsx](../src/app/Evals/_context/EvalContext.tsx) — singleton-backed data, provider reference count, selection context, refresh/cache controls.
- [_context/AnalyticsProvider.tsx](../src/app/Evals/_context/AnalyticsProvider.tsx) — thin `EvalProvider` wrapper.
- [_context/useComparison.ts](../src/app/Evals/_context/useComparison.ts) — **empty placeholder**; the implemented hook lives under `_hooks`.
- [_data/index.ts](../src/app/Evals/_data/index.ts) — nested evaluation schema, Firestore fetch/listener functions, cache keys, cycle/date normalization, comparison aggregation, selection utilities.
- [_types/dataTypes.ts](../src/app/Evals/_types/dataTypes.ts), [_types/evalTypes.ts](../src/app/Evals/_types/evalTypes.ts) — additional/overlapping data contracts; not a single runtime schema validator.
- [_hooks/useComparison.ts](../src/app/Evals/_hooks/useComparison.ts), [_hooks/useEvalCycle.ts](../src/app/Evals/_hooks/useEvalCycle.ts), [_hooks/useSearchShortcut.ts](../src/app/Evals/_hooks/useSearchShortcut.ts) — comparison, cycle selection, keyboard shortcut state.
- [_utils/comparisonUtils.ts](../src/app/Evals/_utils/comparisonUtils.ts), [_utils/dataUtils.ts](../src/app/Evals/_utils/dataUtils.ts), [_utils/routeUtils.ts](../src/app/Evals/_utils/routeUtils.ts) — transformations/comparison helpers and route parsing/building; the builder's `/analytics` prefix is stale in the baseline.
- [api/metabase/route.ts](../src/app/Evals/api/metabase/route.ts) — server integration adapter; separate from `/api/import-metabase`.
- [folder config](../src/app/Evals/folder%20config) — older/planned directory outline, not the authoritative file tree.
- [_data/toolbaseddata.json](../src/app/Evals/_data/toolbaseddata.json), [check_Data.json](../src/app/Evals/check_Data.json) — bundled data artifacts; do not assume they are the live database, an approved seed, or automatically imported.

### Presentation and settings

- Screen renderers: [_pages/EvalRenderer.tsx](../src/app/Evals/_pages/EvalRenderer.tsx), [_pages/ComparisonPage.tsx](../src/app/Evals/_pages/ComparisonPage.tsx).
- Charts: [_charts/EvalCurve.tsx](../src/app/Evals/_charts/EvalCurve.tsx), [_charts/ComparisonChart.tsx](../src/app/Evals/_charts/ComparisonChart.tsx), [_charts/BarRaceChart.tsx](../src/app/Evals/_charts/BarRaceChart.tsx), [_charts/MultiCycleChart.tsx](../src/app/Evals/_charts/MultiCycleChart.tsx), [_charts/FeatureProgressChart.tsx](../src/app/Evals/_charts/FeatureProgressChart.tsx).
- Tables: [_tables/EvalDataTable.tsx](../src/app/Evals/_tables/EvalDataTable.tsx), [_tables/ComparisonTable.tsx](../src/app/Evals/_tables/ComparisonTable.tsx), [_tables/ProductionTable.tsx](../src/app/Evals/_tables/ProductionTable.tsx).
- Navigation/layout: [_components/SidebarAna.tsx](../src/app/Evals/_components/SidebarAna.tsx), [_components/PageHeader.tsx](../src/app/Evals/_components/PageHeader.tsx), [_components/StaticLayoutWrapper.tsx](../src/app/Evals/_components/StaticLayoutWrapper.tsx), [_components/CategoryOverviewPage.tsx](../src/app/Evals/_components/CategoryOverviewPage.tsx).
- Search: [_components/GlobalSearch.tsx](../src/app/Evals/_components/GlobalSearch.tsx), [_components/SearchModal.tsx](../src/app/Evals/_components/SearchModal.tsx), [_components/SearchDropdown.tsx](../src/app/Evals/_components/SearchDropdown.tsx).
- Selection/comparison: [_components/CycleDropdown.tsx](../src/app/Evals/_components/CycleDropdown.tsx), [_components/ComparisonSelector.tsx](../src/app/Evals/_components/ComparisonSelector.tsx), [_components/ComparisonFilters.tsx](../src/app/Evals/_components/ComparisonFilters.tsx).
- Editing/import: [_components/SettingsModal.tsx](../src/app/Evals/_components/SettingsModal.tsx), [_components/CreateEvalTypeModal.tsx](../src/app/Evals/_components/CreateEvalTypeModal.tsx). Settings parses Metabase rows and writes nested Firestore maps; PageHeader also creates eval-type documents.
- Feedback/export: [_components/LoadingState.tsx](../src/app/Evals/_components/LoadingState.tsx), [_components/ErrorBoundary.tsx](../src/app/Evals/_components/ErrorBoundary.tsx), [_components/ChartExportMenu.tsx](../src/app/Evals/_components/ChartExportMenu.tsx).

## Data Progression

### `src/app/Data-Progression/`

This module analyzes dataset distributions by tool, category, feature, subfeature, and cycle. It does not have a per-employee progression model.

- [layout.tsx](../src/app/Data-Progression/layout.tsx), [DataProgressionClientLayout.tsx](../src/app/Data-Progression/DataProgressionClientLayout.tsx), [page.tsx](../src/app/Data-Progression/page.tsx) — metadata, Query/context/sidebar composition, and query-param-selected screen.
- [_hooks/useDataProgressionQueries.ts](../src/app/Data-Progression/_hooks/useDataProgressionQueries.ts) — fixed tool metadata and distribution fetches, cycle/category/feature queries, application cache, Query options.
- [_context/DataProgressionContext.tsx](../src/app/Data-Progression/_context/DataProgressionContext.tsx) — bridges queries into Zustand and aggregates feature/subfeature data across cycles.
- [_stores/dataProgressionStore.ts](../src/app/Data-Progression/_stores/dataProgressionStore.ts) — dataset interfaces, persisted data/selection, cache-validity timestamp, derived statistics.
- [_hooks/useSearchShortcut.ts](../src/app/Data-Progression/_hooks/useSearchShortcut.ts) — keyboard search binding.
- [_utils/insightGenerator.ts](../src/app/Data-Progression/_utils/insightGenerator.ts) — local analytical heuristics and text insights, not a remote AI service.
- Detail screens: [_components/CategoryDetailView.tsx](../src/app/Data-Progression/_components/CategoryDetailView.tsx), [_components/FeatureDetailView.tsx](../src/app/Data-Progression/_components/FeatureDetailView.tsx), [_components/SubFeatureDetailView.tsx](../src/app/Data-Progression/_components/SubFeatureDetailView.tsx).
- Charts: [_components/DistributionCharts.tsx](../src/app/Data-Progression/_components/DistributionCharts.tsx), [_components/FeatureCategoryChart.tsx](../src/app/Data-Progression/_components/FeatureCategoryChart.tsx), [_components/FeatureDistributionChart.tsx](../src/app/Data-Progression/_components/FeatureDistributionChart.tsx), [_components/SubFeatureDistributionChart.tsx](../src/app/Data-Progression/_components/SubFeatureDistributionChart.tsx).
- Navigation/search: [_components/SidebarDataProgression.tsx](../src/app/Data-Progression/_components/SidebarDataProgression.tsx), [_components/PageHeader.tsx](../src/app/Data-Progression/_components/PageHeader.tsx), [_components/EvaluationCycleSelect.tsx](../src/app/Data-Progression/_components/EvaluationCycleSelect.tsx), [_components/GlobalSearch.tsx](../src/app/Data-Progression/_components/GlobalSearch.tsx), [_components/SearchModal.tsx](../src/app/Data-Progression/_components/SearchModal.tsx).
- Supporting UI: [_components/InsightDialog.tsx](../src/app/Data-Progression/_components/InsightDialog.tsx), [_components/ChartExportMenu.tsx](../src/app/Data-Progression/_components/ChartExportMenu.tsx), [_components/LoadingState.tsx](../src/app/Data-Progression/_components/LoadingState.tsx), [_components/ErrorBoundary.tsx](../src/app/Data-Progression/_components/ErrorBoundary.tsx).

## Training, Attendance, and reports

### `src/app/training/`

- [page.tsx](../src/app/training/page.tsx) — static, source-authored handbook content; section chosen by query parameter.
- [layout.tsx](../src/app/training/layout.tsx), [TrainingClientLayout.tsx](../src/app/training/TrainingClientLayout.tsx) — metadata and persistent sidebar/content shell.
- [_components/TrainingSidebar.tsx](../src/app/training/_components/TrainingSidebar.tsx), [_components/PageHeader.tsx](../src/app/training/_components/PageHeader.tsx) — section navigation and search entry.
- [_components/GlobalSearch.tsx](../src/app/training/_components/GlobalSearch.tsx), [_components/SearchModal.tsx](../src/app/training/_components/SearchModal.tsx), [_hooks/useSearchShortcut.ts](../src/app/training/_hooks/useSearchShortcut.ts) — separately authored search index/UI and keyboard shortcut.
- [_components/TableOfContents.tsx](../src/app/training/_components/TableOfContents.tsx) — DOM heading discovery, anchor navigation, active-heading/reading position; not saved learning completion.

### `src/app/Attendance/`

[page.tsx](../src/app/Attendance/page.tsx) now explicitly states that Attendance is unimplemented; the baseline cosmetic progress animation was removed. [layout.tsx](../src/app/Attendance/layout.tsx) supplies the route wrapper. [folderconfi](../src/app/Attendance/folderconfi) sketches an HRMS folder plan, not implemented pages/services.

Retained UI primitives: [Badge.tsx](../src/app/Attendance/components/ui/Badge.tsx), [Button.tsx](../src/app/Attendance/components/ui/Button.tsx), [Card.tsx](../src/app/Attendance/components/ui/Card.tsx), [Input.tsx](../src/app/Attendance/components/ui/Input.tsx), [Modal.tsx](../src/app/Attendance/components/ui/Modal.tsx). These files do not establish an attendance workflow.

### `src/app/report/`

| File | Responsibility |
| --- | --- |
| [page.tsx](../src/app/report/page.tsx) | Select admin or individual view using client RBAC |
| [layout.tsx](../src/app/report/layout.tsx) | Route metadata/wrapper |
| [AdminReport.tsx](../src/app/report/AdminReport.tsx) | Whole monthly-performance document, selected parameter/user, min/max-normalized tiers and charts |
| [InHouseUserReport.tsx](../src/app/report/InHouseUserReport.tsx) | Individual comparison view; baseline still reads identity from sessionStorage |
| [SelectedUser.tsx](../src/app/report/SelectedUser.tsx) | Selected user's distribution/comparison chart |
| [EmailSearchDropdown.tsx](../src/app/report/EmailSearchDropdown.tsx), [ParameterDropdown.tsx](../src/app/report/ParameterDropdown.tsx) | Browser search/filter selection and sessionStorage persistence |
| [_components/ChartExportMenu.tsx](../src/app/report/_components/ChartExportMenu.tsx) | Browser image/CSV/XLSX export |
| [generateReport.tsx](../src/app/report/generateReport.tsx), [ReportSection.tsx](../src/app/report/ReportSection.tsx) | Retained HTML/PDF-report implementations; no current route/component import found |

The `work_sessions` importer and home `ClockTracker` reads use different stores and schemas from these monthly-report documents. No complete producer pipeline joining them was found.

## Legacy dump, tests, and stories

### What “dump” means here

`src/dump/` is outside the App Router, but [ClientLayout](../src/app/ClientLayout.tsx) imports its Redux store and [LegacyModals](../src/app/components/LegacyModals.tsx) uses its selector for thread/comment modals. Do not delete the whole directory merely because its name sounds archival.

### `src/dump/` UI and hooks

- [Button/Button.tsx](../src/dump/Button/Button.tsx), [CommonModal/Modal.tsx](../src/dump/CommonModal/Modal.tsx), [CommonModal/Modal.test.tsx](../src/dump/CommonModal/Modal.test.tsx) — legacy button/modal and test source.
- Dropdown system: [Dropdown/Dropdown.tsx](../src/dump/Dropdown/Dropdown.tsx), [LanguageDropdownItems.tsx](../src/dump/Dropdown/LanguageDropdownItems.tsx), [MainDropdownItems.tsx](../src/dump/Dropdown/MainDropdownItems.tsx), [ThemeDropDownItems.tsx](../src/dump/Dropdown/ThemeDropDownItems.tsx).
- Hooks: [hooks/useClickOutside.ts](../src/dump/hooks/useClickOutside.ts), [hooks/useInput.ts](../src/dump/hooks/useInput.ts), [hooks/useReduxSelector.ts](../src/dump/hooks/useReduxSelector.ts).
- Non-routed screens: [leaderboard/page.tsx](../src/dump/leaderboard/page.tsx), [leaderboard/layout.tsx](../src/dump/leaderboard/layout.tsx), [search/page.tsx](../src/dump/search/page.tsx), [search/layout.tsx](../src/dump/search/layout.tsx).
- Storybook source: [stories/Button.stories.ts](../src/dump/stories/Button.stories.ts), [stories/Modal.stories.ts](../src/dump/stories/Modal.stories.ts). A story file does not imply a configured/running Storybook environment.

### Redux modules — `src/dump/states/`

| Files | Responsibility |
| --- | --- |
| [index.ts](../src/dump/states/index.ts), [hooks.ts](../src/dump/states/hooks.ts) | Store composition and typed hooks |
| [authUser/slice.ts](../src/dump/states/authUser/slice.ts), [authUser/thunk.ts](../src/dump/states/authUser/thunk.ts), [authUser/slice.test.ts](../src/dump/states/authUser/slice.test.ts) | Legacy external-forum auth state/actions/tests, separate from current Firebase/Iron Session |
| [allUsers/slice.ts](../src/dump/states/allUsers/slice.ts), [allUsers/thunk.ts](../src/dump/states/allUsers/thunk.ts), [allUsers/thunk.test.ts](../src/dump/states/allUsers/thunk.test.ts) | Legacy user-directory request/state/test |
| [threads/slice.ts](../src/dump/states/threads/slice.ts), [threads/thunk.ts](../src/dump/states/threads/thunk.ts), [threads/slice.test.ts](../src/dump/states/threads/slice.test.ts), [threads/thunk.test.ts](../src/dump/states/threads/thunk.test.ts) | Legacy threads/votes/comments request/state/tests |
| [profile/slice.ts](../src/dump/states/profile/slice.ts), [profile/thunk.ts](../src/dump/states/profile/thunk.ts), [profile/slice.test.ts](../src/dump/states/profile/slice.test.ts), [profile/thunk.test.ts](../src/dump/states/profile/thunk.test.ts) | Legacy profile request/state/tests |
| [isPreload/slice.ts](../src/dump/states/isPreload/slice.ts), [isPreload/thunk.ts](../src/dump/states/isPreload/thunk.ts), [isPreload/slice.test.ts](../src/dump/states/isPreload/slice.test.ts), [isPreload/thunk.test.ts](../src/dump/states/isPreload/thunk.test.ts) | Preload orchestration/state/tests |
| [leaderboard/slice.ts](../src/dump/states/leaderboard/slice.ts), [leaderboard/thunk.ts](../src/dump/states/leaderboard/thunk.ts) | Legacy leaderboard |
| [commentModal/slice.ts](../src/dump/states/commentModal/slice.ts), [commentModal/thunk.ts](../src/dump/states/commentModal/thunk.ts), [commentStates/slice.ts](../src/dump/states/commentStates/slice.ts) | Comment modal visibility, submission, and selected thread/comment data |
| [dropDownMode/slice.ts](../src/dump/states/dropDownMode/slice.ts), [language/slice.ts](../src/dump/states/language/slice.ts), [theme/slice.ts](../src/dump/states/theme/slice.ts) | Legacy dropdown/language/theme preferences |

The starting `d7e1518` tree contained **10 legacy test-source files**, including [Header.test.tsx](../src/app/components/Header/Header.test.tsx), mostly targeting the older Redux application, with no baseline test script. Those historical facts do not describe the repaired test setup: see the [new test inventory](#repair-test-inventory--presence-is-not-a-pass). The current Node suite does not silently count old Jest files as executed.

## Bundled data, public assets, and tracked metadata

### Data artifacts

- [json/featurewise.json](../src/app/json/featurewise.json), [json/subfeaturewise.json](../src/app/json/subfeaturewise.json), [json/tool-collection.json](../src/app/json/tool-collection.json) — source datasets related to distribution/tool structure.
- Evals datasets and the RTDB seed path are listed above. The current RTDB seed is fictional; other inherited bundled data still warrants sensitivity/licensing review. This guide describes schemas instead of reproducing records.
- Upload helpers have buttons capable of writing bundled content to Firestore. They were not mounted or executed for this review. A filename ending in `seed.json` is not permission to import it.

### `public/` top-level assets

These are static bytes served by Next, not independent features. No assertion is made about licensing or whether every asset is still referenced.

[Default_Dark.jpg](../public/Default_Dark.jpg), [Default_Dark.png](../public/Default_Dark.png), [dark-background.jpeg](../public/dark-background.jpeg), [light-background.png](../public/light-background.png), [rect-logo.png](../public/rect-logo.png), [square-logo.png](../public/square-logo.png), [vector.png](../public/vector.png), [vercel.svg](../public/vercel.svg), [wordmark-logo.svg](../public/wordmark-logo.svg).

### `public/Images/` handbook and interface assets

Grouped only for navigation; each tracked file has its own link.

- Chapter 2: [2.0.png](../public/Images/2.0.png), [2.1.png](../public/Images/2.1.png), [2.2.png](../public/Images/2.2.png), [2.3.png](../public/Images/2.3.png), [2.4.png](../public/Images/2.4.png), [2.5.png](../public/Images/2.5.png), [2.6.jpeg](../public/Images/2.6.jpeg).
- Chapter 5 opening: [5.0.png](../public/Images/5.0.png), [5.0.16.0.png](../public/Images/5.0.16.0.png).
- Chapter 5.1: [5.1.1.png](../public/Images/5.1.1.png), [5.1.2.png](../public/Images/5.1.2.png), [5.1.2.1.png](../public/Images/5.1.2.1.png), [5.1.3.png](../public/Images/5.1.3.png), [5.1.4.png](../public/Images/5.1.4.png), [5.1.5.png](../public/Images/5.1.5.png), [5.1.6.png](../public/Images/5.1.6.png), [5.1.7.png](../public/Images/5.1.7.png), [5.1.8.png](../public/Images/5.1.8.png), [5.1.9.png](../public/Images/5.1.9.png), [5.1.10.png](../public/Images/5.1.10.png), [5.1.11.png](../public/Images/5.1.11.png).
- Chapter 5.2: [5.2.0.png](../public/Images/5.2.0.png), [5.2.0.1.png](../public/Images/5.2.0.1.png), [5.2.1.png](../public/Images/5.2.1.png), [5.2.2.png](../public/Images/5.2.2.png), [5.2.3.png](../public/Images/5.2.3.png), [5.2.4.png](../public/Images/5.2.4.png), [5.2.5.png](../public/Images/5.2.5.png), [5.2.6.png](../public/Images/5.2.6.png), [5.2.7.png](../public/Images/5.2.7.png), [5.2.8.png](../public/Images/5.2.8.png), [5.2.9.png](../public/Images/5.2.9.png), [5.2.10.png](../public/Images/5.2.10.png), [5.2.11.png](../public/Images/5.2.11.png), [5.2.12.png](../public/Images/5.2.12.png), [5.2.13.png](../public/Images/5.2.13.png), [5.2.14.png](../public/Images/5.2.14.png), [5.2.15.png](../public/Images/5.2.15.png), [5.2.16.png](../public/Images/5.2.16.png).
- Chapter 5.3: [5.3.png](../public/Images/5.3.png), [5.3.1.png](../public/Images/5.3.1.png), [5.3.2.png](../public/Images/5.3.2.png).
- Tool examples: [AnnotationsAsana.png](../public/Images/AnnotationsAsana.png), [Canva_BadDesign.png](../public/Images/Canva_BadDesign.png), [Canva_GoodDesign.png](../public/Images/Canva_GoodDesign.png), [G-Sheets_PoorlyPopulated.png](../public/Images/G-Sheets_PoorlyPopulated.png), [G-Sheets_WellPopulated.png](../public/Images/G-Sheets_WellPopulated.png), [Trello_PoorlyPopulatedBoard.png](../public/Images/Trello_PoorlyPopulatedBoard.png), [Trello_WellPopulatedBoard.png](../public/Images/Trello_WellPopulatedBoard.png), [PromptAsana.jpg](../public/Images/PromptAsana.jpg), [Prompting1.png](../public/Images/Prompting1.png), [Table1.jpg](../public/Images/Table1.jpg), [Table2.jpg](../public/Images/Table2.jpg).
- Logos/illustrations/icons: [3d-vector-robot-chatbot-ai-600nw-2301916351-2.jpg](../public/Images/3d-vector-robot-chatbot-ai-600nw-2301916351-2.jpg), [GeneralLogo.jpg](../public/Images/GeneralLogo.jpg), [Logo-removebg-preview.png](../public/Images/Logo-removebg-preview.png), [Softage_logo.png](../public/Images/Softage_logo.png), [bulb.png](../public/Images/bulb.png), [chatbot.png](../public/Images/chatbot.png), [flag_icon.png](../public/Images/flag_icon.png), [internet.png](../public/Images/internet.png), [logo-ring.png](../public/Images/logo-ring.png), [notabswitching.png](../public/Images/notabswitching.png), [redirect.png](../public/Images/redirect.png), [refresh.png](../public/Images/refresh.png), [shortcut.png](../public/Images/shortcut.png), [shortcutdemo.png](../public/Images/shortcutdemo.png), [x-2-removebg-preview.png](../public/Images/x-2-removebg-preview.png), [Screenshot_2025-01-22_at_12.44.10_PM.png](../public/Images/Screenshot_2025-01-22_at_12.44.10_PM.png).

### Tracked macOS metadata

Root and Functions metadata were listed earlier. The remaining tracked `.DS_Store` files are [src/.DS_Store](../src/.DS_Store), [app/.DS_Store](../src/app/.DS_Store), [(auth)/.DS_Store](../src/app/(auth)/.DS_Store), [Evals/.DS_Store](../src/app/Evals/.DS_Store), [api/.DS_Store](../src/app/api/.DS_Store), [components/.DS_Store](../src/app/components/.DS_Store), [forums/.DS_Store](../src/app/forums/.DS_Store), [forums/[category]/.DS_Store](../src/app/forums/[category]/.DS_Store), [forums/[category]/[forumId]/.DS_Store](../src/app/forums/[category]/[forumId]/.DS_Store), [dump/.DS_Store](../src/dump/.DS_Store), [dump/hooks/.DS_Store](../src/dump/hooks/.DS_Store). They have no domain responsibility and were not interpreted as application data.

## Review and verification limits

- The long inventory preserves the **560-file starting tree** with repair annotations; the supplement maps newly inspected scripts/tests/helpers. It is not a new Git audit or a count of every current/generated file. Git internals, dependencies, builds and ignored secrets/data are excluded.
- Source was read and searched across routing, providers, identity, rules, services, stores, main screens, data models, integration adapters, and scheduling. File/link coverage and static import/caller checks support the inventory; they do not prove all branches are reachable or every function works.
- Earlier baseline coverage counts are historical. Current documentation checks validate relative targets and guide headings, except the parent-owned VERIFICATION target while it is being created. Removed middleware is deliberately not linked. Documentation checks are not application tests.
- **No app build, lint, unit test, integration test, emulator, seed, browser session, remote data access, or deployment was run by this documentation pass.** Existing test files are not passing-test evidence. No original embedded credential was used.
- Diagrams are source-authored explanations, not captured runtime traces or browser acceptance evidence. No rendered-diagram or application screenshot verification is claimed by this pass.
- The fork retains upstream history, including past credential exposures; removing active literals does not revoke or erase them. No license file was present upstream or in the inspected repair tree; no license or ownership permission is invented. See [README attribution](../README.md#attribution-and-sensitive-history).
- For the actual data flows and persistence contracts, read [SYSTEM-DESIGN](./SYSTEM-DESIGN.md). For design alternatives, risk priorities, and interview answers, read [TRADEOFFS](./TRADEOFFS.md).
