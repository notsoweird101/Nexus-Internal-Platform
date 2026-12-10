# Nexus design tradeoffs, risks, and interview deep dives

[Codebase and inventory](./CODEBASE.md) · [System design](./SYSTEM-DESIGN.md) · [Repairs](./REPAIRS.md) · [Verification](./VERIFICATION.md)

## Scope: explanation, not invented design history

Reconciliation date: **1 December 2026 (Asia/Calcutta)**. **Baseline** means upstream `d7e15187fecb5711b3b39e5953d4596959efe70b`; **current repair** means source reconciled with [README](../README.md) and [REPAIRS](./REPAIRS.md). The detailed design discussion is retained, but resolved baseline findings are not presented as current defects. Links open the current checkout. Source implementation and runtime acceptance remain different evidence classes.

The source shows **what was built**, but it does not establish every original design motive. “Benefit,” “likely rationale,” and “recommendation” below are this review's engineering interpretation, **not statements attributed to the original author**. Some choices are reasonable tradeoffs; exposed credentials and missing authorization are defects, not defensible speed-versus-security choices.

No original credentials, employee records, token values or private service URLs are reproduced or used. This documentation pass runs no package/app commands and makes no source/config/test/Git changes. Parent-observed tests are recorded separately in [VERIFICATION](./VERIFICATION.md); they are not new test executions by this pass. No original live service was accessed. Upstream history, including exposed credentials, is retained, and no license file is present; source cleanup is neither credential rotation nor permission to redistribute.

For the requested deeper caching discussion, read [Caching deep dive and a FastAPI PostgreSQL alternative](./SYSTEM-DESIGN.md#caching-deep-dive-and-a-fastapi-postgresql-alternative). It covers current Nexus defects, what to cache and not cache, before/after frontend and SQL/API examples, revision-gated cache-aside, authorization, stale-refill races, stampedes, outages, reconnects, an exact module migration map, and recommended tests. All Python/PostgreSQL/Redis examples there are **proposed**, not an implemented or benchmarked backend.

## Contents

1. [The system in ninety seconds](#the-system-in-ninety-seconds)
   - [Current repair decisions and remaining costs](#current-repair-decisions-and-remaining-costs)
2. [Decision records and alternatives](#decision-records-and-alternatives)
3. [Risk register](#risk-register)
4. [Practical evolution path](#practical-evolution-path)
5. [Proposed verification contracts](#proposed-verification-contracts)
6. [Interview questions and defensible answers](#interview-questions-and-defensible-answers)
7. [Claims to avoid](#claims-to-avoid)

## The system in ninety seconds

Nexus is a **modular Next.js application with browser-heavy Firebase access**, not a microservice architecture. Most feature services are TypeScript modules imported into the browser; Firebase rules, rather than a Next controller for every operation, must authorize their reads and writes. Next provides the server-rendered shell, encrypted-cookie session handling, and a few integration adapters.

Firestore stores boards, team tasks, newer forums, evaluation results and analytical inputs. RTDB stores invitations, presence, older forums, notifications and scheduling receipts. Storage holds attachments/preview images. Firebase Auth and an Iron Session cookie coexist; the repair binds the verified Firebase UID to the application invitation key on the server and issues claims for direct SDK access.

The strengths are rapid feature composition, built-in realtime delivery, interactive screens and relatively little custom server infrastructure. The repair establishes a substantially better identity/rules/worker foundation without replacing the whole application. Multiple remote-state owners, non-atomic task mirrors, broad reads, incomplete privacy/revocation and unfinished product workflows remain. **The next improvements should complete policy and data contracts, not add Redis or microservices by default.**

Evidence: [root layout](../src/app/layout.tsx), [client composition](../src/app/ClientLayout.tsx), [board service](../src/app/boards/_services/boardService.ts), [session route](../src/app/api/session/route.ts), [rules](../firestore.rules), [presentation/source comparison](./SYSTEM-DESIGN.md#presentation-claims-versus-source).

### Current repair decisions and remaining costs

| Decision implemented in the repair | Why it is useful | Cost / what it does not prove |
| --- | --- | --- |
| Next **16.4.6**, explicit Webpack, React/React DOM **18.3.1** retained | Modernizes the runtime while limiting inherited UI churn; build concurrency is bounded | React 18 emits a deprecation warning; React 19 remains planned. Production builds and scoped browser checks pass, but dependency/production gaps remain. |
| Real loopback emulators for **`demo-nexus-local`**, not fake login/browser data | Exercises actual Auth, SDK writes, rules, transactions and transport with fictional records | Does not establish cloud IAM, indexes, quotas, provider behavior, latency or production security. Use [exact ports/setup](../README.md#local-ports), not a live upstream project. |
| Verified token → atomic authoritative invitation binding → claims → **24-hour** encrypted cookie → forced token refresh before business providers | Preserves existing app IDs while removing caller-selected roles and login-before-claims failures | Requires a complete claim-revocation lifecycle beyond session checks; Firestore/Storage cannot read live RTDB invitations. |
| Exact **`APP_ORIGIN=http://127.0.0.1:3012`** locally; configured HTTPS origin in production | Avoids relying on Next's normalized internal request origin; mutations reject missing/foreign origins | `localhost`, port/scheme changes and trailing slash are not interchangeable. Configuration must match the externally used origin; proxy headers are not an implicit bypass. |
| Discoverable [src/proxy.ts](../src/proxy.ts) and synchronous session-derived permissions | Early page rejection without recursive HTTP calls; UI no longer waits on directory loading or falls back to admin/access after a timeout | Proxy and UI gates are not database/API authorization; live server guards and rules remain required. |
| One trusted worker for both schemas, browser publishers disabled | Database transactions/leases/receipts survive retries and do not depend on an open tab | RTDB root CAS is correctness-first but contends broadly; no exactly-once external delivery or bounded publication delay. |
| Canonical new writes with backward `FB_` decoding; native Timestamp/SDK objects preserved | Queries/rules agree on IDs/status and dates; old content remains readable | Historical encoded query fields/malformed timestamp maps still need trusted migration; encoding never provided secrecy. |
| Firestore memory cache by default, cache clearing on sign-in/logout | Reduces automatic disk retention on shared workstations | Custom IndexedDB, persisted stores, other tabs and previously downloaded data still need an explicit retention policy. |
| Opt-in, server-only integrations; token/debug APIs retired | Explicit provider/credential authority, no default enterprise side effects, honest disabled errors | No rate-limiter/outbox/exactly-once delivery or live-provider acceptance; Git history still contains past exposures. |

The combined local-emulator suite and production builds pass. The initial hot-reload exploration hit chunk timeouts, so compiled-production browser acceptance is recorded separately. [VERIFICATION](./VERIFICATION.md) owns exact counts, browser scope and remaining audit findings; local success is not production certification.

## Decision records and alternatives

### 1. One Next.js app with feature folders, rather than independent services

**Observed:** App Router pages, layouts, route handlers, hooks, stores, and feature services share one application package. Firebase Functions has its own package/build. Many files under `_services` run in the browser. The root forces dynamic rendering for cookie access, while most business datasets are fetched after client mount.

**Benefit / inferred rationale:** One deployment unit makes UI work, navigation, shared components, session context, and feature-to-feature integration straightforward. It is a practical starting point for an internal platform with one engineering team.

**Cost:** Feature boundaries are organizational, not strongly enforced. Teams imports board services; global providers initialize older forum/user state; large page controllers mix concerns. Shared libraries and client dependencies can increase initial work. “Next.js” does not mean every screen has server-fetched data or an SEO-friendly dataset in its initial HTML.

**Alternative:** A modular server/backend-for-frontend (BFF) within the same repository can centralize privileged workflows without introducing microservices. Independent services become worthwhile when ownership, deployment cadence, isolation, or measured load requires them—not merely because there are many feature folders.

**Recommendation:** Keep the deployment simple. Establish domain contracts and import boundaries first; separate pure domain functions, browser adapters, and server-only adapters. Move critical commands behind trusted boundaries selectively rather than rewriting every read at once.

Sources: [ClientLayout](../src/app/ClientLayout.tsx), [Teams service](../src/app/Teams/_services/team-service.ts), [Functions package](../functions/package.json).

### 2. Direct Firebase Web SDK access, rather than REST for every operation

**Observed:** Board/team/forum code issues `getDoc`, `getDocs`, `onSnapshot`, `updateDoc`, RTDB reads/writes, and Storage uploads directly. The Next API is not the universal data plane.

**Benefit:** Realtime listeners and Firestore persistence are available without writing a transport server. There are fewer custom CRUD endpoints to maintain, and latency need not include an extra application-server hop.

**Cost:** Every client write is untrusted. The actual policy must be expressible and tested in rules; a client query filter does not enforce membership. Cross-store commands are difficult to make atomic. Schema migrations must account for older clients still writing data. Backend observability and centralized request budgeting are less uniform.

**Alternatives:**

- **Rules-first direct access:** retain live reads and simple owner-scoped writes, with server-visible identity/membership and field validation.
- **BFF commands plus direct reads:** put invites, role edits, completion invariants, imports, scheduling, and deletion into trusted commands; keep appropriately scoped live reads.
- **All access through a backend:** strongest centralized control, but realtime delivery/offline behavior and transport infrastructure must be implemented or deliberately reduced.

**Recommendation:** A hybrid fits this code better than adding thin unauthenticated proxies. An Admin-backed endpoint is not automatically safer: Admin bypasses client rules, so it must check authorization itself. Fix rules for all direct paths even after adding secure APIs.

Sources: [board service](../src/app/boards/_services/boardService.ts), [RTDB rules](../database.rules.json), [Firestore rules](../firestore.rules), [trust boundaries](./SYSTEM-DESIGN.md#runtime-and-trust-boundaries).

### 3. Firebase identity plus an Iron Session cookie

**Baseline:** the browser scanned invitations after Google sign-in and supplied app identity/role/access to the session endpoint. Verifying the Firebase token did not make those accompanying fields authoritative.

**Current repair:** real emulator password sign-in or live Google sign-in sends only an ID token. The server verifies token/verified email, resolves one active lowercase-email invitation, transactionally binds UID and join bookkeeping, sets `nexusUserId`/`nexusRole`/`nexusAccess`/`nexusEnabled`, then saves the cookie. The browser forces token refresh before business providers. Session-update ignores requested role fields and refreshes from live authority.

**Benefit:** Firebase handles identity-provider mechanics while Iron Session supplies convenient server-rendered session context without a separate session database. A self-contained encrypted cookie can be read across server instances sharing the configured secret.

**Cost:** Two lifecycles and two identifiers must agree. A valid cookie does not authenticate the SDK, and Firebase sign-in alone does not establish invited platform membership. Cookie TTL/maxAge and initial logical expiry now agree at **24 hours**; refresh retains the original deadline. Server authorization rechecks the invitation and Auth account, but direct SDK tokens and cached data can outlive a role edit. More live server reads also mean authorization availability depends on the configured local/cloud services.

**Alternatives:** Use Firebase session cookies for the server plus client Firebase state, or keep Iron Session but issue only server-derived application identity. A server-side session store offers explicit revocation and smaller cookie payloads at the cost of another dependency/read. None of these choices solves role authority if ordinary clients can edit the authoritative directory.

**Recommendation after repair:** retain the trusted mapping, server-derived roles and aligned lifetime rather than reopening client role writes for compatibility. Complete invitation-edit → Auth claim synchronization/revocation, multi-tab/offline-data handling, unique-invitation and last-admin policies. Revalidation currently updates/clears claims when reached; it is not an automatic trigger on every direct invitation edit. Treat “Firebase principal” and “permitted employee” as distinct checks.

Sources: [AuthContext](../src/app/context/AuthContext.tsx), [session identity](../src/app/lib/session-identity.ts), [session POST/GET/DELETE](../src/app/api/session/route.ts), [session update](../src/app/api/session/update/route.ts), [cookie configuration](../src/app/lib/session-config.ts), [revocation limits](./DATABASE-SECURITY.md#no-promise-of-immediate-revocation).

### 4. Firestore and RTDB together, rather than one database

**Observed:** Newer business entities use Firestore, while invitations, presence, legacy forums, notifications, scheduling, previews, and clock reads use RTDB. RTDB is not merely a transient event bus.

**Benefit:** RTDB's connection/disconnect primitives suit presence. Firestore's document/query model suits independent tasks, comments, filtering, and snapshots. Retaining existing RTDB features can avoid an immediate large migration.

**Cost:** Two rule languages, indexes/query patterns, timestamp conventions, backup/retention policies, and cost models must be managed. Cross-store operations cannot use one Firestore transaction. Identity authority in RTDB and business memberships in Firestore make policy harder to keep consistent.

**Alternatives:** Keep RTDB only for connection presence and migrate durable business entities to Firestore; or use a relational primary database for memberships, tasks, reporting, and audit history, with a separate realtime mechanism where justified. A wholesale database change is expensive and not necessary to fix many current defects.

**Recommendation:** Define a canonical owner for each entity. Keep RTDB presence if useful, but avoid making new copies of core identity or business facts without an explicit synchronization contract. A migration needs record-ID mapping, dual-read/compatibility strategy, validation, and a retirement point.

Sources: [data-path catalog](./SYSTEM-DESIGN.md#data-model-and-exact-persistence-paths), [presence store](../src/app/stores/user-data-store.ts), [old forum context](../src/app/context/ForumContext.tsx).

### 5. Nested maps and embedded arrays, rather than independently addressable records

**Observed — inherited data design retained in the repair:** `forumshift` embeds a category's forums; `Evals/{evalType}` embeds category/provider/cycle/feature data; monthly reporting packs many users into aggregate documents. Tasks embed assignments, completion entries and status history. New authorization does not normalize those arrays/maps or change their update/privacy unit.

**Benefit:** A single read supplies a convenient complete view; components can group, compare, and search without many joins. This is easy to author and useful for small bounded data.

**Cost:** Whole documents become privacy and update units. Returning one employee's metric from an all-user payload has already transferred everyone else's data. Independent writers contend on shared maps/arrays, and unbounded history grows read payloads and documents. TypeScript interfaces do not prevent malformed historical records.

**Alternatives:** Subcollections for cycles, completions, events, and memberships; bounded summary documents for screens; relational tables for join-heavy reporting. Each increases query/planning work but reduces hot shared update surfaces and permits finer access controls.

**Recommendation:** Normalize **independently authorized or unbounded** children first. Preserve summary documents only as derived views with documented provenance, freshness, and recomputation. Add runtime validation and schema versions at write/import boundaries.

Sources: [forum management](../src/app/forumshift1/_services/forumsManagementService.ts), [Evals schema](../src/app/Evals/_data/index.ts), [report reads](../src/app/report/InHouseUserReport.tsx), [task types](../src/app/boards/_types/board.types.ts).

### 6. Board tasks and team tasks as two editable copies

**Observed:** A team task can create a real board task, then create a `team-tasks` document containing the board/task references. Client services mirror selected fields and completion in both directions. Comments remain separate. Status spelling also differs between the two models.

**Benefit:** Existing board UX can be reused while team allocation has a convenient team-wide collection and data shape. This avoids immediately reworking either feature's screens.

**Cost:** The code has no durable task-mirror worker or unique relationship constraint. A successful first write followed by a failed mirror leaves drift. Some actions bypass the shared mirror method. Deletion, assignment, completion and comments do not have one uniform contract. This is **best-effort synchronization**, not guaranteed eventual consistency: convergence has no durable retry/reconciliation mechanism. Repaired rules stop a team mirror from bypassing private-board access, but do not repair data drift; broad ordinary-user/all-task or boardTaskId-only queries may now be denied.

**Alternatives:**

1. One canonical task with `teamId`, `boardId`, and `listId`, queried into two views.
2. A canonical command plus an explicitly read-only projection maintained by a retryable server worker.
3. A trusted transaction updating both Firestore documents for fields that genuinely must remain duplicated, with a stable mapping and compatible rules.

**Recommendation:** Prefer one task identity. If a projection is needed, expose synchronization state and reconciliation instead of allowing both representations to independently own every field. Model comments as one thread unless separate conversations are intentional.

Sources: [team-task service](../src/app/Teams/_services/team-task-service.ts), [board mirroring](../src/app/boards/_services/boardService.ts), [team task UI](../src/app/Teams/_components/TeamTaskDetailModal.tsx).

### 7. React Query, Zustand, custom IndexedDB, SDK cache, context, and legacy Redux

**Observed:** These layers coexist, and Zustand stores substantial remote data. Evals uses its own singleton/context. Main and alternate board providers have different Query settings. Redux is still mounted even though it mostly serves older UI. There is **no Redis layer** in the inspected runtime.

**Benefit:** Each library solves a real local problem: Query handles async mutation/query lifecycle; Zustand supports granular shared selections; custom IndexedDB improves repeat navigation; Firebase caches documents; context supplies feature selections. Incremental adoption can reduce rewrite risk. **Current change:** Firestore SDK persistent cache is no longer enabled by default; it uses memory. The separate custom IndexedDB layer was not removed.

**Cost:** The same task or dataset can have several cached versions and invalidation mechanisms. TTL expiry in one layer does not notify the others. A “clear cache” action can clear unrelated feature data, yet leave another persistence layer intact. Unscoped cache keys risk retaining data across account/project changes. Duplicate query listeners are not automatically deduplicated because React Query deduplicates promise fetches.

**Alternatives:** One remote-state owner per feature, with Zustand limited to UI state, or a documented store-owned live-data architecture without redundant Query copies. Persist only explicitly chosen data; Firebase SDK caching may already cover some needs.

**Recommendation:** Keep the repaired sign-in/logout clearing and memory-cache default, but write down each dataset's owner, key, freshness contract, subscription owner, invalidation event and retention behavior. Include principal, project/environment, filter, cursor and relevant policy version in persistent cache identity where appropriate. Existing custom keys are not automatically scoped. Remove redundant layers after evidence, not by an all-at-once library rewrite or an unproven “logout clears everything” assertion.

Sources: [cache manager](../src/app/utils/cacheManager.ts), [single-board store](../src/app/boards/_stores/single-board-store.ts), [Evals singleton](../src/app/Evals/_context/EvalContext.tsx), [state-layer matrix](./SYSTEM-DESIGN.md#cache-and-state-layers).

### 8. Broad realtime listeners, rather than bounded queries or polling

**Observed:** Selected boards attach task listeners per list. Cross-board/all-team task views and the global directory/presence store can consume large sets. Some methods support cursors, but live subscriptions remain unbounded. Older forum counts fetch post trees; new category count code also performs additional post queries.

**Benefit:** Changes appear across users without manual refresh. Full in-memory data makes local filtering, drag/drop, and derived analytics easy.

**Cost:** Read/transfer work grows with matched data and active viewers, not merely the number of rendered cards. Reconnects and duplicated subscriptions matter. Permission changes must invalidate or terminate subscriptions. Returning `[]` on a listener error can make an authorization/index failure look like an empty board.

**Alternatives:** Bounded live windows plus cursor pagination for history; per-user task indexes/read models; lazy subscription to visible/selected contexts; periodic fetches for slow-changing analytics; server-produced count/summary documents.

**Recommendation:** Decide which data genuinely needs realtime behavior. Measure matched documents and bytes per screen, then narrow queries. Do not advertise “pagination” when a listener still downloads every item. Deduplicate subscriptions with explicit ownership/reference counting and test unmount, user-change, and reconnect behavior.

Sources: [filtered task methods](../src/app/boards/_services/boardService.ts), [all-team task subscription](../src/app/Teams/_services/team-task-service.ts), [category count service](../src/app/forumshift1/_services/categoriesService.ts).

### 9. Optimistic UI and client-side read-modify-write invariants

**Observed:** Mutation hooks and stores provide optimistic updates. Completion reads a task, appends a user entry, decides whether all assignees finished, then writes replaced arrays/derived fields. Membership, likes, and view maps use similar patterns. Integer list/task positions are rewritten during reorder operations.

**Benefit:** Immediate UI feedback is valuable for interactive work. Arrays and integer ordering are simple to inspect and initially easy to implement.

**Cost:** An optimistic display is not a committed invariant. Concurrent finishers can overwrite one another's completion entries. Updating membership from a stale array can lose changes. Batching writes does not protect the reads used to calculate them. Two reorder operations may start with different assumptions.

**Alternatives:** Per-user completion documents with deterministic IDs; transactions or version/precondition checks; atomic set operations where the invariant permits them; fractional/rank ordering with a tie-breaker and rebalance policy. CRDTs are possible for collaborative ordering but add complexity and do not solve access control.

**Recommendation:** Specify invariants first: only an assignee may complete, each assignee at most once, and fully complete iff the authoritative assignment set is satisfied. Enforce them in a trusted transaction/rules design. Keep optimistic feedback, but reconcile confirmed state, rollback correctly, and display pending/error states.

Sources: [completeTaskByUser](../src/app/boards/_services/boardService.ts), [TeamTaskService.markComplete](../src/app/Teams/_services/team-task-service.ts), [board mutation hooks](../src/app/boards/_queries/single-board-queries.ts).

### 10. Multi-step browser workflows, rather than durable jobs

**Observed:** Invite then email; create team/stats then board then evaluation setup; upload files then write metadata; accept a board request then update another RTDB tree; delete database records then attempt selected Storage cleanup. Several follow-up failures are logged but do not fail the initial action.

**Benefit:** Linear client code is quick to build and has little server orchestration. Optional enrichments such as a missing preview can sensibly fail without discarding a task.

**Cost:** The browser can close between steps. Firestore, RTDB, Storage, SMTP, and external APIs do not share one transaction. Retrying a whole workflow can duplicate resources. “Success” may mean only its first step, while cleanup can leave comments, archived lists, or files behind.

**Alternatives:** A trusted command writes the canonical state and an outbox/job record together; an idempotent worker handles external side effects with attempt status and retry. Use staged upload references and bounded orphan cleanup. Use a saga/compensation policy only where undo is meaningful—not as a claim that email delivery can be rolled back.

**Recommendation:** Distinguish optional enrichment from required business effects. Model pending/complete/failed states, deterministic idempotency keys, attempts, and reconciliation. Mark destructive entities with a tombstone, then perform resumable recursive cleanup rather than relying on an open tab.

Sources: [Users invitations](../src/app/Users/page.tsx), [team creation](../src/app/Teams/_services/team-service.ts), [board cleanup](../src/app/boards/_services/boardService.ts).

### 11. Trusted scheduled publication instead of browser intervals

**Baseline:** multiple browser checkers and a Web/Admin-mismatched Functions implementation processed RTDB work nontransactionally; failure could be followed by queue removal. Firestore schedules had no automatic publisher. A browser timer could demonstrate the UI quickly, but could not provide a durable scheduling contract.

**Current repair:** both browser checkers are no-ops. One Admin-backed worker supports the two retained schemas. RTDB uses transactional two-minute leases and a final fenced root compare-and-swap to write a deterministic destination, durable receipt and source removal atomically. Firestore uses a transaction on the same scheduled document. Failures retain work; daily cleanup only recovers expired leases. The sandbox supervisor invokes a built worker once per minute, not once per browser tab. The real adapter now translates the empty root sentinel to `ref('/')`.

**Benefit:** retry safety follows from database state, not optimistic flags or process concurrency settings. A stale lease holder cannot overwrite a newer source through the worker protocol. Retained receipts acknowledge redelivery without resetting likes/views or resurrecting a deleted post. Firestore needs no extra lease for a single-document state change with no external side effect.

**Cost:** source and destination occupy separate RTDB roots, so their lowest transactional ancestor is the **whole database**. Root CAS contends with unrelated writes; scans and retained receipts grow. Scheduled Firestore documents are scanned by status and ID, with native Timestamp validation, not a comprehensive legacy-data migration. The worker does not reauthorize the author at execution or deliver external notifications. Authors/moderators still have manual operations allowed by rules. This is not an exactly-once or bounded-delay claim for all possible writers.

**Alternative / recommendation:** keep the repaired protocol for the current small local layout; move source/output/ledger under a smaller common ancestor, co-located Firestore job, or dedicated queue when scale warrants it. Define replay/receipt retention and author-revocation policy before adding destructive cleanup. Preserve offline race/failure tests **and** real transport checks—the original fake accepted `ref('')`, which the native SDK rejected.

Sources: [disabled legacy checker](../src/app/forums/Components/ScheduledPostsChecker.tsx), [disabled new checker](../src/app/forumshift1/_components/Posts/ScheduledPostsChecker.tsx), [RTDB worker](../functions/src/scheduling/rtdb.ts), [Firestore worker](../functions/src/scheduling/firestore.ts), [scheduler contract](./SCHEDULING.md).

### 12. Source-authored handbook and browser analytical calculations

**Observed:** Training is static content plus navigation/search. Evals imports/displays stored cycles. Data Progression groups dataset distributions. Reports read monthly documents and calculate tiers in the browser. Attendance is a placeholder. Some eval summary values are random; a team evaluation helper explicitly generates mock results.

**Benefit:** Useful content and analytical views can be delivered before a CMS, learning-record service, evaluator, or aggregation pipeline exists. Browser calculations are inexpensive to develop for bounded inputs.

**Cost:** A screen label can imply a capability the data model does not implement. Static search/sidebar/content can drift. Reporting definitions such as min/max tiers or 90% of the maximum are not population percentiles. Whole-data downloads scale poorly and can expose more data than the user needs.

**Alternatives:** A CMS plus enrollment/completion records for an LMS; immutable evaluation-run records and actual execution jobs for an evaluator; per-user authorized report documents and scheduled aggregate computation for reporting. These are different products, not hidden toggles in the present UI.

**Recommendation:** Keep truthful product labels and provenance. Document metric numerator/denominator, units, timestamps, data source, and aggregation method. Replace randomized indicators with measured values or clearly marked demonstrations. Build the missing producer/authorization models before claiming end-to-end operations.

Sources: [training](../src/app/training/page.tsx), [Attendance](../src/app/Attendance/page.tsx), [eval overview](../src/app/Evals/[evalType]/page.tsx), [team mock evaluation](../src/app/Teams/_services/team-service.ts), [individual report thresholds](../src/app/report/InHouseUserReport.tsx).

### 13. Rich HTML and attachment previews

**Observed:** TipTap/HTML content, mentions, attachment URLs and previews are stored. Selected forum renderers and the repaired board-comment renderer sanitize with DOMPurify; other inherited HTML paths still require a complete audit. The **baseline** “encryption” helper used reversible URI/Base64; the repaired helper writes canonical values and backward-decodes old `FB_` text while preserving SDK prototypes. Browser preview extraction still sends URLs to Microlink and may copy assets into Storage; it is separate from the opt-in server integrations.

**Benefit:** Rich discussion is more expressive than plain text; previews improve task context. Reusing a rich editor reduces custom UI work.

**Cost:** Sanitization must be consistent at every rendering boundary. Encoding is not secrecy, and canonical-write compatibility does not migrate historical query fields. Repaired Storage rules constrain types/sizes/ownership, including an explicit `resource == null` create guard, but shared flat paths and token-bearing URLs remain a confidentiality risk. A client rate counter is not a trusted quota. Upload plus metadata creation is non-atomic; existing ownerless uploads cannot be self-deleted under the tightened rules. Shared preview cleanup can also break another task's reference.

**Alternatives:** Store a validated structured editor document and render an allowlisted subset; use one shared sanitizer for permitted HTML; authorize private downloads; accept public links only for external previews or require explicit permission. Preview generation can be an optional queued server job with strict destination/size/time limits.

**Recommendation:** Treat text, file bytes, URLs, and metadata as untrusted input with separate policies. Use ordinary transport/at-rest protection and real authorization; introduce content encryption only if its key-management/search/moderation tradeoffs are actually required. Do not describe `FB_` encoding as protection.

Sources: [encoding helper](../src/app/utils/encryption.ts), [board comment renderer](../src/app/boards/[id]/_components/TaskCommentSection.tsx), [new post renderer](../src/app/forumshift1/[categoryId]/[forumId]/[postId]/PostDetailView.tsx), [preview service](../src/app/boards/_services/linkPreviewService.ts).

### 14. Incremental legacy coexistence and route design

**Observed:** `/forums` and `/forumshift1` remain separate systems. Boards and Teams have query-selected detail screens alongside nested routes; duplicate providers/hooks/schema shapes remain. **Repair:** Evals links/settings now use `/Evals`, and `/boards/[id]` redirects to `/boards?boardId=...`. The removed, misplaced middleware is replaced by discoverable `src/proxy.ts`. Other legacy case/path assumptions still need route acceptance.

**Benefit:** Query parameters keep a persistent shell and make selected task/modal state shareable. A parallel implementation can permit gradual migration without immediately disrupting the older UI.

**Cost:** Two implementations become permanent maintenance without a retirement contract. The baseline missing-page/misplaced-middleware findings illustrated why filenames alone are not route proof. The repair fixes those specific paths, not every old browser-identity reader or absent chat/admin destination. A redirect avoids duplicating the board provider tree, but its contract still needs final browser acceptance.

**Alternatives:** Consistent nested routes with parallel/intercepted modal routes where necessary, or a deliberate query-param convention with a central route builder. Choose one forum authority and migrate explicitly instead of pretending both stores are the same data.

**Recommendation:** Test the route table, centralize typed URL builders, and name alternate experiments clearly. Retire unused files only after import and behavior checks; `src/dump` still supplies the mounted Redux store and modal state.

Sources: [route map and pitfalls](./CODEBASE.md#page-route-map), [boards entry](../src/app/boards/page.tsx), [Teams entry](../src/app/Teams/page.tsx), [Evals route builder](../src/app/Evals/_utils/routeUtils.ts), [template](../src/app/template.tsx).

### 15. Next route handlers as integration adapters

**Baseline:** several email/Metabase/Zoho handlers embedded original credentials/configuration or lacked uniform authorization; a diagnostic-looking provider endpoint could perform writes.

**Current repair:** SMTP, both Metabase flows, Zoho employee insertion and YouTube oEmbed are explicitly opt-in, server-only adapters. Active APIs use a live invitation/Auth-validated session and exact mutation Origin, bounded input/provider responses and sanitized errors. Raw-token GET and provider-debug **GET/POST** are permanently retired with `410`; no flag restores them. YouTube uses oEmbed, not Data API/duration. The Users UI now distinguishes a saved invitation from email acceptance, and Evals calls the correct route.

**Benefit:** The server is an appropriate place for provider credentials, CORS-independent requests, timeouts, and external response normalization. It avoids intentionally shipping enterprise secrets to the browser.

**Cost:** Admin bypasses Firebase rules, so server authorization must remain independently correct. Fresh request-local Metabase authentication avoids the old long-lived process cache but adds provider round trips/login quota pressure. Timeouts do not necessarily cancel a remote write, multi-batch imports can partially commit, and no durable outbox/rate limit prevents repeated authorized operations. Endpoint existence still does not prove HR UI synchronization, inbox delivery or live-provider acceptance.

**Recommendation after repair:** retain the opt-in/guard/validation/redaction boundary. Add least-privilege operator-owned provider configuration, explicit approval, safe staging acceptance, shared rate limits and durable reconciliation where needed. Long provisioning/imports may warrant jobs instead of a request timeout. The retired endpoints stay retired. Rotate exposed credentials out of band: a faithful fork retains historical commits, so active-source cleanup alone does not undo exposure.

Sources: [API guard](../src/app/lib/api-guard.ts), [integration runtime](../src/app/lib/integration-runtime.ts), [email adapter](../src/app/api/sendEmail/route.ts), [Evals Metabase adapter](../src/app/Evals/api/metabase/route.ts), [work-session importer](../src/app/api/import-metabase/route.ts), [retired debug route](../src/app/api/simple-zoho-test/route.ts), [integration contracts](./INTEGRATIONS.md).

## Risk register

Priority expresses work needed before handling real employee/business data. This is **source-based risk analysis**, not a demonstrated exploit or incident. Rows explicitly distinguish resolved baseline mechanisms from residual production work; selected local passes do not certify the entire application.

| Priority | Finding and evidence | Why it matters / required direction |
| --- | --- | --- |
| P0 — residual lifecycle | Baseline client-selected session roles/IDs are **repaired** by [server identity](../src/app/lib/session-identity.ts); trusted refresh ignores role payloads | Finish invitation-edit claim synchronization/revocation, uniqueness and last-admin policy; do not infer immediate cross-service revocation from a passing server disable check |
| P0 — policy completeness | Baseline invitation escalation and broad board access are **repaired** by [RTDB](../database.rules.json) and [Firestore rules](../firestore.rules) | Preserve negative direct-SDK coverage; remaining privacy/per-field validation is narrower than the entire client permission matrix |
| P0 — historical exposure | Hard-coded active integration secrets and unguarded adapters are **repaired/retired**, not erased from upstream history | Original owner must revoke/rotate past exposures. No original service was accessed. Resolve absent licensing before reuse beyond permitted forking. |
| P0 | [Private-post filtering](../src/app/forumshift1/_queries/useForumPostsQuery.ts) occurs after fetching; [post detail](../src/app/forumshift1/[categoryId]/[forumId]/[postId]/PostDetailView.tsx) checks location but not the same privacy policy | Hiding a post card is not confidentiality. Enforce read policy before data reaches the browser, including direct-detail access |
| P1 — migration | UID/app-key rule mismatch and encoding of **new** authorization/query/Timestamp fields are **repaired** | Historical encoded query fields and malformed timestamp maps still need trusted migration; decoder compatibility alone cannot make old records queryable |
| P1 | Rich-text safety must be consistent across all inherited renderers | Board comments now use DOMPurify and have a browser regression; extend validated rendering/input policy everywhere. HttpOnly alone is not XSS protection. |
| P1 | [Board/team mirrors and completion arrays](../src/app/Teams/_services/team-task-service.ts) use separate read-modify-write operations without a shared transaction | Rules now guard access, not convergence: lost completion entries, divergent status/assignees and inconsistent deletion still need canonical entities/transactional invariants |
| P1 | Baseline scheduler loss/SDK/browser-worker defects are **repaired**; [trusted protocol](./SCHEDULING.md) retains work and publishes both schemas | Root contention/full scans, malformed jobs, author-revocation policy, receipt retention and operational ticking remain. New client lease-denial test awaits execution. |
| P1 | [Storage rules](../storage.rules) now constrain upload paths/types/sizes/owners and guard creates with `resource == null` | Flat shared reads and download-token URLs are not private board attachments; complete controlled delivery, uploader metadata, scanning and reference-aware cleanup |
| P1 | [Persisted cache keys](../src/app/utils/cacheManager.ts) are not intrinsically principal/project scoped; logout paths differ | Shared-device/account-switch retention and stale permission data; one documented reset/revalidation contract across SDK, Query, stores, and browser storage |
| P1 | [Individual reports](../src/app/report/InHouseUserReport.tsx) still consume all-user aggregates; supported report/tool reads are now explicitly allowed | Reader/rules compatibility is repaired, not confidentiality. Use per-user authorized projections and verify live indexes/query contracts. |
| P1 | Evals routing, board path redirect and [Next proxy](../src/proxy.ts) are **repaired** | Other legacy route/storage assumptions and final browser flows remain unverified; early page gating is not API/rules authority |
| P1 | Diagnostic/log retention still needs a production policy | The debug-session page is retired with HTTP 404 and routine production console logs are stripped. Review remaining warnings/errors and other diagnostic paths. |
| P2 — scale/maintainability | [Per-list/all-board listeners](../src/app/boards/_services/boardService.ts), all-team reads, full directory/presence, embedded histories | Read/transfer/write amplification and browser work; bounded live windows, summary read models, retention and measurements |
| P2 | [Query cursor omitted from cache key](../src/app/boards/_services/boardService.ts), inconsistent TTL ownership, [cycle-independent store freshness](../src/app/Data-Progression/_context/DataProgressionContext.tsx) | Stale or repeated pages despite apparently healthy caches; query-complete keys and one remote-state owner |
| P2 | [Random eval summary values](../src/app/Evals/[evalType]/page.tsx), [mock runner](../src/app/Teams/_services/team-service.ts), [percentile-like report labels](../src/app/report/InHouseUserReport.tsx) | Misleading operational decisions; provenance and mathematically correct metric definitions |
| P2 | [Non-strict TypeScript](../tsconfig.json), `any` casts and duplicate modules; new targeted tests coexist with legacy sources | Compilation and targeted boundary tests do not cover every feature invariant; add incremental strictness, runtime schemas and workflow/concurrency acceptance |

**Important:** observed local passes establish selected behavior in a controlled development environment, not production security, delivery guarantees or full feature completion. Conversely, repaired baseline mechanisms should not be described as still broken merely because broader acceptance remains unfinished.

## Practical evolution path

This is a dependency-ordered evolution path, **not implementation performed by this documentation pass**. Repair foundations already present are identified below; exit evidence remains in [VERIFICATION](./VERIFICATION.md), not inferred from a checkbox or guessed user-count threshold.

### Stage A — implemented local foundation; finish acceptance

- **Implemented:** isolated Auth/Firestore/RTDB/Storage, create-if-missing fictional seed, guarded setup/supervisor and disabled named integrations.
- **Implemented:** environment-only runtime configuration, random local session secret, aligned identity/lifetime, exact external Origin, correct Next proxy and canonical new writes.
- **Remaining:** clean-machine/compiled-production and final browser acceptance; old browser-storage consumers, cache isolation, public-hosting controls and dependency audit/migration work. Original credential rotation is a separate owner action, not something local source edits accomplish.

**Exit evidence:** clean-machine setup instructions and actual local checks with fictional identities; no unintended external request path during default startup. No real credential is required just to explore the app.

### Stage B — implemented core boundaries; complete authorization lifecycle

- **Implemented:** protected invitation/role authority, UID binding, trusted claims, live server checks, board/mirror boundaries and Storage upload guards.
- Define a policy matrix for admin, team lead, ordinary member, nonmember, disabled user, and unauthenticated caller.
- Retain direct rules and privileged API enforcement; extend per-field validation and cover remaining UI/query compatibility instead of relaxing provenance guards.
- Make sensitive read models match access boundaries, particularly private forums and employee reports.

**Exit evidence:** negative emulator/rules tests and handler tests, including direct SDK access rather than only hidden-button assertions. Client permission UX remains, but is not the proof.

### Stage C — make workflows deterministic

- Choose canonical task/member entities and normalize identity/status/timestamp forms.
- Protect completion and reorder invariants against concurrent clients.
- **Already repaired for automatic publication:** browser scheduling is disabled in favor of a trusted transactional worker. Next address scale/retention/author-revocation and migration, retaining the repaired failure semantics.
- Add outbox/retry/reconciliation for email, imports, provisioning, and recursive cleanup.

**Exit evidence:** failure injection after each step, duplicate/retry tests, multi-client contention tests, and recovery after the initiating tab/server disappears.

### Stage D — simplify data ownership and measure performance

- Standardize remote-state ownership and query-complete, identity-scoped persistence keys.
- Bound subscriptions and page historical data. Produce small authorized summaries for home/analytics/reporting.
- Move unbounded embedded histories/cycles to addressable records; define retention.
- Track listener count, matched documents, reconnect reads, snapshot bytes, write amplification, cache staleness, and integration duration/errors.

**Exit evidence:** workload measurements and budgets per screen/action. No “8x faster” or cost-saving percentage without before/after measurements.

### Stage E — add infrastructure only for a measured need

- Redis is reasonable for shared server-side rate limits, coordination, or expensive server-owned read models **if** those paths now exist and need it.
- An analytics warehouse/relational reporting store may make sense when joins, historical reporting, and governance dominate.
- Split services only for independent operational ownership, isolation, or workloads; keep simple CRUD in a modular app if it suffices.
- Add operational runbooks: backups/restores, retention/deletion, audit trails, alerting, secret rotation, staged migrations, and rollback/reconciliation.

**Exit evidence:** the added component solves a measured constraint and has an owner, failure behavior, security policy, and cost budget. A second cache or database is not automatically a scaling strategy.

### A defensible cost model

Let a screen initially match `D` documents, have `V` active viewers, and receive `C` relevant document changes during a measurement interval. A rough **delivered-document workload** begins with `V × D`, plus change deliveries, reconnects, explicit refetches, and overlapping query ownership. This is not an exact Firebase billing equation: SDK cache behavior, query/index work, provider rules, and subscription sharing must be measured.

For this code, reduce `D` and unnecessary live viewers/subscriptions before adding another cache. Count all effects of one action: task write, mirrored task write, history/metadata changes, notification writes, preview downloads/uploads, and eventual cleanup. RTDB tree size and update frequency drive transfer; attachments drive stored/downloaded bytes; dynamic Next requests and long integrations drive server work.

No price estimate is justified without region, workload, retention, and payload measurements. [SYSTEM-DESIGN's cost section](./SYSTEM-DESIGN.md#scaling-and-cost-model) lists the relevant provider references and workload levers.

## Proposed verification contracts

**This documentation pass runs none of these checks.** Some contracts now have repair tests and parent-observed local passes; others remain proposed. Use [VERIFICATION](./VERIFICATION.md) for exact execution rather than treating this table as either “all untested” or “all passed.” Never use original live enterprise services to fill the gaps.

| Area | High-value local test | Contract to demonstrate |
| --- | --- | --- |
| Session | Tampered role/app ID in login JSON; expired cookie; stale role; disabled invitation; Firebase/cookie principal mismatch | Trusted identity, aligned expiry, and explicit revocation/revalidation |
| Rules | Unauthenticated, nonmember, ordinary member, lead, admin, and disabled-user direct reads/writes | Data-plane policy holds without UI cooperation; role authority cannot be edited by ordinary users |
| Private forum | Unauthorized list, direct-document/detail, comment, attachment, and cached access | No private payload crosses the authorization boundary |
| Board completion | Two assignees finish simultaneously; repeat completion; unassigned user; assignment changes | No lost entries; idempotency; correct derived fully-complete status |
| Task mirrors | Reject/interrupt the second write; replay; delete one representation | Either one canonical record or visible, recoverable projection lag |
| Scheduler | Two workers claim a job; crash after publish; failed destination write; stale claim; repeated run | One durable publication effect; queue items not lost before success |
| Cleanup | Archived list, nested comments, shared preview, upload-without-document, interrupted deletion | Bounded resumable cleanup without deleting still-referenced data |
| Cache/listeners | Page 1 then page 2, cycle change, role change, account/project switch, remount, reconnect | Correct keys, no stale cross-identity data, bounded listener lifetime |
| Imports | Quoted CSV cells, malformed types, duplicate source rows, partial chunk failure, concurrent import | Validated deterministic data, visible partial failure, safe retry |
| Routes | Every page/API map entry and generated deep link; query-param and nested route variants | No stale `/analytics`, wrong-case, or absent-page assumptions |
| HTML/files | Malicious stored HTML, unsafe URL scheme, oversized/wrong-type upload, nonowner download | Shared safe rendering and independently enforced Storage policy |
| Reports | Known fictional distributions including ties/zeros/outliers and even-sized populations | Correct named statistics, authorized granularity, explicit provenance |
| Integration adapters | Mock transports only: disabled mode, unauthenticated/nonadmin caller, timeout, invalid destination, provider failure | No accidental outbound work; bounded errors; no secret/provider payload leakage |

The baseline's ten legacy component/Redux test sources remain historical inventory, not current suite totals. [New tests and worker fixtures](./CODEBASE.md#repair-test-inventory--presence-is-not-a-pass) cover policy, integrations, real rules/Auth/API transport and worker races. [VERIFICATION](./VERIFICATION.md) records executed results and limitations; a build or test-file count cannot substitute for actual workflow acceptance.

## Interview questions and defensible answers

### 1. “Walk through the architecture without relying on the presentation.”

**Answer:** One Next 16.4.6 App Router application supplies a dynamic session shell, early cookie proxy and guarded integration handlers; React 18 is retained with a deprecation warning. Most business data goes directly from browser SDK services to Firebase rules. Server-bound invitations produce claims and a 24-hour Iron Session cookie. A separate Admin worker publishes both forum schemas, with a local minute supervisor and no browser publishers. There is no Redis. See the [current architecture](./SYSTEM-DESIGN.md#current-repair-architecture).

### 2. “Where is the actual security boundary?”

**Answer:** At Firebase rules for direct SDK access and live identity/role checks in privileged server handlers. Proxy, PermissionGate, AuthGuard and Zustand roles are UX—not the authority. Current rules enforce invitation and board/mirror boundaries, but forum payloads/shared files still have broader visibility than the UI suggests. Synchronous fail-closed permission initialization is a UX repair, not a confidentiality proof.

### 3. “Why is token verification alone insufficient?”

**Answer:** A verified token proves its Firebase identity, not a role or invitation key submitted beside it. The baseline copied those JSON fields; the repair ignores them, resolves one active invitation by verified email, atomically binds UID, issues claims and saves a server-derived cookie. The browser then refreshes its token before data access. Protected RTDB authority is necessary too; fixing only the endpoint would not stop direct role writes.

### 4. “Why have two user IDs, and how would you fix them?”

**Answer:** Application data uses an invitation key while Firebase Auth uses UID. The repair preserves app IDs through trusted `nexusUserId` claims and a server-bound `firebaseUid` on the invitation; it does not rewrite every domain reference. This limits migration scope but requires claim synchronization/revocation and historical backfill. I would not fix legitimate-write failures by granting every authenticated user ownership.

### 5. “Does an encrypted HttpOnly cookie make the app XSS-safe?”

**Answer:** No. It blocks ordinary script access to the cookie value, but injected script can still act as the user and access data exposed to the page/browser stores. Board comments need a consistent sanitization policy; the Base64 helper is unrelated to cookie cryptography and provides no confidentiality.

### 6. “Why use both Firestore and RTDB?”

**Answer:** Firestore fits independent document queries; RTDB fits connection presence and already hosts legacy data. The tradeoff is duplicated operational/security knowledge and no cross-store transaction. I would keep both only where their responsibilities are explicit, not describe RTDB as just pub/sub.

### 7. “How does opening a board work?”

**Answer:** `/boards` reads board/task query parameters. Hooks initialize Zustand stores and custom caches, fetch metadata/lists, and attach Firebase listeners. Client membership/task-visibility checks shape the UI/query. Mutations use the browser service and invalidate/update selected cache layers. Server enforcement must separately exist in rules. Follow [useSingleBoard](../src/app/boards/_hooks/useSingleBoard.ts).

### 8. “Does moving a card to Done complete it?”

**Answer:** Not inherently. List membership/position, status, and per-assignee completion are separate fields. Completion methods decide whether all assignees finished and then set derived status/time fields. The UX and data invariants must define whether a move should call that transition; a list name alone is not authority.

### 9. “What race occurs when two assignees complete the same task?”

**Answer:** Both can read the same completion array, append different entries, then overwrite each other. A batch of the final writes would not protect those reads. Use transactional/versioned updates or deterministic per-assignee completion records, and derive fully-complete status from an authoritative assignment set.

### 10. “Are board and team tasks eventually consistent?”

**Answer:** They are best-effort mirrored, but the source does not guarantee eventual convergence. Failed second writes are often logged without a durable retry. A canonical task plus read-only projection is simpler; if two copies remain, add deterministic mapping, versioning, retries, and reconciliation.

### 11. “How do you guarantee a scheduled post is published once?”

**Answer:** The baseline did not. The current worker uses a transactional lease plus fenced root CAS/receipt in RTDB and a same-document transaction in Firestore. Both browser workers are disabled; the local supervisor ticks once per minute. Replays preserve one durable publication effect within that protocol, even after a lost acknowledgement, but I would not promise exactly-once external delivery, a one-minute deadline, or safety against arbitrary manual writers. The root adapter fix to `ref('/')` demonstrates why real transport tests complement fakes.

### 12. “Would Redis fix the performance problems?”

**Answer:** Not as a blanket addition. Most reads bypass Next and go directly to Firebase, so a Redis cache in an API route would not intercept them. First measure listener/query sizes and simplify local ownership. Redis might later serve shared rate limits, coordination, or server-owned summaries, with its own invalidation/failure policy.

### 13. “Why can pagination still read too much?”

**Answer:** The initial cursor query and live listener are different paths. The selected-board listener has no corresponding limit, and several dashboard paths fetch all data then slice locally. The custom filtered-task cache also omits the cursor. Inspect network/read workload and keys, not just the presence of a Load More button.

### 14. “What is the cache invalidation strategy?”

**Answer:** There isn't one uniform strategy: SDK persistence, custom TTL IndexedDB, Query invalidation, Zustand snapshots, context singletons, and localStorage coexist. I would define one remote owner per dataset and explicit keys/freshness/invalidation/logout contracts. A listener updating one store does not prove every copy was invalidated.

### 15. “Can the app work completely offline?”

**Answer:** No. Firestore now defaults to memory cache; custom IndexedDB and persisted stores still exist but are not a platform-wide offline contract. OAuth, live server session checks, RTDB, uploads, SMTP and Metabase have their own connectivity needs. Define supported offline actions, stale-data retention and account-switch behavior explicitly rather than treating cache presence as offline acceptance.

### 16. “How would you make invitations and email reliable?”

**Answer:** The UI still saves the invitation then requests email, but now checks the HTTP result and distinguishes saved from accepted/disabled/failed. A durable outbox would make pending delivery/retry/reconciliation explicit instead of requiring the browser to finish both steps. It should use deterministic jobs and safe re-invitation policy. SMTP acceptance is still not inbox delivery, and a timeout can leave remote completion uncertain.

### 17. “Why not put every evaluation in one document?”

**Answer:** It minimizes reads for small complete views, but it couples authorization, payload size, and writes across unrelated categories/cycles. Independent histories eventually need subcollections or another normalized model, with compact summary documents for charts. Choose based on actual access/update patterns and provider limits, not a blanket SQL-versus-NoSQL slogan.

### 18. “Are the analytical labels statistically correct?”

**Answer:** Some require correction. Admin low/mid/high tiers use normalized min/max ranges, not quantiles. Individual “top 10%” compares a value with 90% of the maximum, not a population percentile. Some eval overview indicators are random. I would define formulas and provenance, then test known fictional datasets before presenting them as operational insights.

### 19. “Which advertised modules are actually incomplete?”

**Answer:** Attendance is explicitly unimplemented; Training is a static handbook without enrollment/completion persistence; Evals visualizes/imports results, and a team evaluation helper is mock code. Automatic scheduling **is now wired** for canonical RTDB/Firestore schemas, but not deployed to production or a legacy-data migration. Zoho remains an opt-in API, not proven automatic HR UI synchronization. The [claim comparison](./SYSTEM-DESIGN.md#presentation-claims-versus-source) separates these states.

### 20. “How would you control cost as usage grows?”

**Answer:** Measure initial matched documents, live update/reconnect work, snapshot bytes, write amplification, stored attachments, and external-call duration/quotas. Bound live windows, move broad analytics to authorized summaries, reduce duplicate listeners, and retain/delete data deliberately. I would not quote a price or savings percentage without region/workload measurements.

### 21. “Why not move immediately to microservices or SQL?”

**Answer:** Neither automatically fixes authorization, cache ownership, or task invariants. A modular BFF and canonical task model can solve those inside the existing deployment. SQL can be valuable for relational reporting/constraints, and services for independent ownership/isolation, but a migration needs evidence and a validation/rollback plan.

### 22. “What would you test first?”

**Answer:** First, local-only configuration and identity/policy boundaries; then concurrent completion and failed mirror/scheduling/import steps; then cache/account changes and every generated route. Use fictional emulator data and mock external transports. Legacy tests or a compiled UI cannot establish these guarantees.

### 23. “What has this review actually verified?”

**Answer:** Cite the exact commands and outcomes in [VERIFICATION](./VERIFICATION.md): offline logic, real emulator authorization/identity/worker transport, production builds, and browser workflow checks establish different things. State the tested browser/device scope and unresolved live-provider, privacy, consistency and dependency gaps. Do not invent a single “all green” production claim.

## Claims to avoid

- “All requests go through a secure backend.” Most feature traffic uses the browser SDK.
- “RBAC is enforced because buttons are hidden.” Enforcement belongs in rules/privileged handlers.
- “All authenticated users are invited employees.” Firebase identity and platform admission are separate.
- “The app uses Redis.” It does not in the reviewed implementation.
- “All server state is in React Query.” Multiple stores/contexts/direct reads own remote data.
- “Batch writes make the entire workflow atomic.” Reads, later writes, Storage, RTDB, and external side effects remain outside that group.
- “Mirrored tasks are guaranteed to converge.” The repair protects access but still has no durable task-mirror reconciliation contract.
- “The scheduler fix means every background/business workflow is done.” Automatic publication is repaired; HR sync, outboxes, LMS progression and Attendance are separate, incomplete capabilities.
- “Base64 content is encrypted” or “HttpOnly makes the app XSS-safe.” Neither is an accurate security explanation.
- “Offline persistence means every feature works offline.” Connectivity requirements differ by service/workflow.
- “The local demo/build proves production readiness.” Policy, concurrency, recovery, and operational evidence are separate.
- “Every feature/dependency is production-ready.” Passing local suites cover stated scenarios, not all inherited workflows, live providers, confidential-data policy or remaining dependency findings.
- “Removing credentials from current files erased the exposure” or “a public fork is licensed for any reuse.” History remains and no license was present; rotation and rights require separate action.
- “The original author chose this for reason X.” Present inferred benefits/tradeoffs as inference unless supported by an actual design record.

For exact path/model details, return to [SYSTEM-DESIGN](./SYSTEM-DESIGN.md). For a source-reading sequence and every baseline tracked file, use [CODEBASE](./CODEBASE.md).
