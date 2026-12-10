# Scheduled posts: current repair, guarantees and local operation

[Run locally](../README.md) · [System design](./SYSTEM-DESIGN.md) · [Rules and limits](./DATABASE-SECURITY.md) · [Repairs](./REPAIRS.md) · [Verification](./VERIFICATION.md)

## Status and scope

**Reconciled 1 December 2026 (Asia/Calcutta).** **Baseline `d7e1518`:** browser timers competed with a Functions implementation that mixed Web/Admin SDKs, could remove queued posts after a failed publish, and did not automatically publish the Firestore schema. **Current repair:** one trusted **Firebase Admin SDK** worker handles both databases, with the existing `publishScheduledPosts` and `cleanupScheduledPosts` exports retained. Importing the Functions entry registers handlers without initializing an app, discovering credentials or opening a database connection.

The application integration is now present, not just a rollout recommendation:

- Both [legacy browser checker](../src/app/forums/Components/ScheduledPostsChecker.tsx) and [new-layout checker](../src/app/forumshift1/_components/Posts/ScheduledPostsChecker.tsx) are **no-op compatibility components**. No browser interval automatically publishes.
- [scripts/local.mjs](../scripts/local.mjs) invokes the built trusted worker immediately, then **once per minute**, skipping a tick if the previous pass is still running. It is independent of browser tabs. Missing worker build output produces a warning rather than silently substituting browser publishing.
- RTDB reserved lease/control fields and durable receipts are guarded from client forgery. [DATABASE-SECURITY](./DATABASE-SECURITY.md#scheduler-control-fields-and-receipts) describes the exact limits; author cancellation/manual post operations are not universally prohibited.
- [encryption.ts](../src/app/utils/encryption.ts) now keeps **new writes canonical** and backward-decodes old `FB_` text without flattening Timestamp/FieldValue/Date/File/SDK objects. The old claim that service-class **new** writes still encode scheduling fields is obsolete. Historical stored encoded/malformed records still need a separate trusted migration.
- The [native RTDB adapter](../functions/src/scheduling/adminStores.ts) converts the worker's empty root sentinel into **`ref('/')`**. The real SDK rejects `ref('')`; an early fake-store test missed that transport difference.

No original live service, deployment or historical-data migration was accessed/performed. Offline worker tests and real local transport evidence are recorded separately from browser and production-environment scope in [VERIFICATION](./VERIFICATION.md).

## Contents

- [Current repair architecture](#current-repair-architecture)
- [Schemas: canonical new writes versus historical data](#schemas-canonical-new-writes-versus-historical-data)
- [RTDB publication protocol](#rtdb-publication-protocol)
- [Firestore publication protocol](#firestore-publication-protocol)
- [Local operation and exact environment](#local-operation-and-exact-environment)
- [Security and rollout state](#security-and-rollout-state)
- [Deployment and operational limits](#deployment-and-operational-limits)
- [Verification checkpoint](#verification-checkpoint)

## Current repair architecture

```mermaid
flowchart TD
    Browser["Browser composer — claims/rules-authorized schedule creation"]
    OldQueue["RTDB scheduled_posts"]
    NewPosts["Firestore postshift — status scheduled, native Timestamp"]
    Local["Local supervisor — built worker once per minute"]
    Cloud["Cloud Scheduler — only after separate deployment"]
    Worker["Trusted Admin worker; independent store passes"]
    Claim["RTDB transaction — lease, owner token, fingerprint"]
    Commit["Fenced root CAS via ref('/')"]
    Effects["Atomic post + receipt + source removal"]
    FSTx["Firestore transaction — recheck and publish same document"]
    Browser --> OldQueue
    Browser --> NewPosts
    Local --> Worker
    Cloud -.-> Worker
    Worker --> Claim
    OldQueue --> Claim
    Claim --> Commit
    Commit --> Effects
    Worker --> FSTx
    NewPosts --> FSTx
    Disabled["Both former browser publishers return null"]
```

The worker is privileged server code, not a browser role or a session-cookie consumer. Admin bypasses rules. The normal browser creation path uses the repaired **Auth → server invitation binding → claims → 24-hour cookie → forced token refresh** flow, but the worker does **not** revalidate the author's current invitation/forum membership at execution. That is a separate remaining policy decision. The diagram explains source contracts, not a captured cloud execution trace.

## Schemas: canonical new writes versus historical data

| Source | Current representation / support | Historical compatibility |
| --- | --- | --- |
| [Legacy composer](../src/app/forums/Components/postModal.tsx) | RTDB `scheduled_posts/{categoryId}/{forumId}/{queueId}` with plain zoned ISO `scheduledFor`, canonical status/content/IDs. Supported. | Worker also accepts the known `FB_` representation of `scheduled` and an omitted legacy status. Other statuses are not eligible. Historical content is copied, not decrypted by the worker. |
| Legacy publication | RTDB `post/{categoryId}/{forumId}/{destinationId}`. Queue path determines routing, not payload location fields. | Existing same-forum publications with the exact opaque `uniqueId` can be adopted without rewriting them. Old duplicate posts are not merged/deleted. |
| [New-forum composer](../src/app/forumshift1/_components/Posts/postModal.tsx) | Firestore `postshift/{id}` with plaintext `status: "scheduled"`, native `Timestamp` in `scheduledFor`, canonical location/author fields. Supported in place. | No automatic conversion of encoded query fields or timestamp-shaped maps. |
| [PostService create/update](../src/app/forumshift1/_services/postService.ts), [compatibility utility](../src/app/utils/encryption.ts) | Retained `encryptObject` calls now pass values through unchanged. `Timestamp.fromDate` and `serverTimestamp()` keep their native types. **Current canonical scheduling schema is supported.** | The baseline recursive writer could encode status/location/author and flatten SDK objects. Already-stored encoded statuses are not returned by the plaintext scheduled query; malformed time maps are retained/reported invalid if encountered. |

Backward decoding improves reads **after retrieval**. It cannot make an encoded Firestore status match `where('status', '==', 'scheduled')`, reconstruct every malformed historical timestamp or migrate an entire database. No worker guesses timestamp-map formats or imports browser encryption code. Some inherited source comments still describe the old encoder; the current utility's pass-through behavior is authoritative.

`PostService.publishScheduledPost()` remains a client manual status helper; the automatic worker does not call it. Publication is not moderation approval or an audience/privacy migration. `FB_` was reversible obfuscation, never confidentiality.

## RTDB publication protocol

Implementation: [RTDB worker](../functions/src/scheduling/rtdb.ts), [shared helpers](../functions/src/scheduling/common.ts), [Admin adapters](../functions/src/scheduling/adminStores.ts).

1. Scan the legacy queue for eligible due records. Require a valid **zoned ISO instant with a real calendar date**. Locale strings, zone-less dates, invalid dates, numbers, missing values and timestamp-shaped objects are not guessed. The exact due boundary is inclusive.
2. **Claim the current source in an RTDB transaction.** Recheck status/time/retry eligibility/lease availability. Store a random owner token, a **two-minute** `leaseUntil`, attempt counter and payload fingerprint in reserved `_scheduler`. Keep legacy `processing` fields compatible while claimed.
3. **Commit a fenced multi-location patch inside a root RTDB transaction.** Recheck the owner token, lease expiry, current due time/status and payload fingerprint against the latest transactional snapshot. Atomically write publication + durable receipt + source removal. Failed checks abort without partial effects. A lost acknowledgement can hide a successful commit, so retries consult receipts rather than assuming every error means nothing was written.
4. On failure, conditionally release **only that owner's** lease and record a retry time. A failed release/crash leaves the source and an expiring lease; later minute passes can reclaim it without waiting for daily cleanup.

### Why the final update is a root transaction

Legacy source and destination occupy separate top-level trees. Their lowest common ancestor is the database root. A normal `root.update({ destination: payload, source: null })` is atomic, but **cannot conditionally check a lease**. Reading the lease first and then updating unconditionally allows an expired worker to delete a newer source or overwrite a newer publication.

Here the patch is applied **inside** the root compare-and-swap. Every SDK transaction retry re-evaluates checks after takeover or concurrent edits. There is no separate publish/delete sequence and no unconditional commit after a lease read. Reducers handle initially uncached `null` safely rather than treating it as proof a real source is absent.

**Native transport detail:** the worker abstraction uses an empty path to mean root; the adapter resolves that sentinel to `database.ref('/')` for reads/transactions. It does not call the native SDK with `ref('')`. This repair was needed after fake-store tests passed but real transport rejected the empty path.

**Tradeoff:** root CAS reads/compares the entire database and contends with unrelated writes. This is correctness-first for the inherited layout, not a high-throughput queue. Large/busy databases need co-located work/output/ledger under a smaller ancestor or a dedicated transactional queue. Transaction exhaustion/timeouts retain work; they do not authorize deletion.

### Deterministic IDs and deduplication

- A nonblank string `uniqueId` is an **opaque, immutable idempotency key**, scoped by category/forum paths. Destination is `scheduled-` plus a SHA-256 digest of the versioned identity. No decryption is needed; arbitrary token characters never become path characters.
- Without a usable string `uniqueId`, the queue ID is the destination ID. Identical source keys in different forums/categories are independent.
- Durable receipts live at `_scheduling_receipts/{categoryId}/{forumId}/{identityHash}` and record destination ID, original publication-payload hash, source ID and receipt time.
- Matching receipts acknowledge redelivery without resetting destination likes/views/later edits. Retained receipts also prevent an old job resurrecting a deleted post.
- A same-forum legacy publication with the **exact same opaque** `uniqueId` can be adopted even with an older/random destination ID. Existing publication wins and is not overwritten. Historical duplicates are not repaired.
- Reusing a receipted identity for different content is a conflict: retain the new source. Malformed receipts/ancestors or an unrelated occupied destination also retain it. Do not reuse queue/unique IDs for new logical jobs.
- Seeing an ID during an in-memory scan is never sufficient to delete a duplicate. A failed first candidate cannot cause another candidate to be discarded without committed publication/receipt evidence. Future duplicates remain until due.

Because equality is opaque, a historically encoded unique ID and its decoded spelling are **not automatically the same key**. A migration must preserve or explicitly map that identity instead of casually decoding/reusing it.

Receipts are intentionally **not aged out**. Deleting them shortens replay protection. Compaction requires a separately designed replay horizon/retention/migration policy; this worker has no such purge.

### Failure, leases and cleanup

Persisted exponential backoff is 60 s, 120 s, 240 s, and so on, capped at one hour. There is no attempt-count/age-based terminal deletion. The scheduled handler reports partial failures and **throws** so cloud execution can retry; continued minute passes also retry retained work. Failure in one store does not prevent unrelated due work in the other.

Old `processing: true` is respected for one hour from a valid numeric `processingStarted`. Expired legacy flags can be recovered. Malformed processing/lease times are retained for operator repair, not treated as permission to steal work.

`cleanupScheduledPosts` now means **recover expired leases only**. Each recovery transaction rereads the current lease, so it cannot clear a newer owner. It never deletes a schedule because it is old, overdue, invalid or failed, and never deletes receipts/published posts. Old overdue valid schedules remain publishable.

## Firestore publication protocol

Implementation: [Firestore worker](../functions/src/scheduling/firestore.ts).

- Query **plaintext** `status == "scheduled"`, paging 100 document IDs at a time in document-ID order. This avoids a status-plus-timestamp composite requirement but still needs the ordinary status index. Future/malformed native-schema candidates are inspected instead of hidden by a time filter.
- Read each document again in a transaction. Require existence, scheduled status and a **native Admin SDK `Timestamp`** due at that transaction check. Client native Timestamps serialize to the database and read back through Admin as native timestamps; JSON-shaped historical maps do not.
- Update only `status: "published"` and `publishedAt: FieldValue.serverTimestamp()` in that transaction. Keep the same document ID; no copy or source deletion.
- Concurrent transactions retry/recheck. Rescheduling into the future, cancellation/status change, deletion or another publication prevents a stale update. Repeated ticks do not refresh an already-published document's publication time.
- No separate lease is required for this single-document transition without external side effects.
- Preserve content, privacy, moderation, attachments, counters, created time and scheduled time. Publication is **not moderation approval** and does not change privacy flags. The current rules still expose forum payloads broadly to invitees; preserved flags are not a confidential audience ACL.
- The worker does not revalidate forum existence/author membership. Creation/edit permission is enforced upstream; execution-time revocation remains a separate design requirement.
- Different IDs are different jobs. No trustworthy cross-document idempotency key exists here, so cross-document content deduplication is **not claimed**.

A failed transaction leaves the document intact. A commit with a lost acknowledgement is retry-safe: the next transaction sees published status. Both databases are processed independently; there is no cross-store transaction or exactly-once external delivery promise.

## Local operation and exact environment

The [README quick start](../README.md#quick-start) owns install/build/start instructions. The [root scripts](../package.json) now include Functions build, scheduling tests, one-pass scheduling and emulator test aliases; they are no longer suggestions awaiting integration.

| Layer | Behavior |
| --- | --- |
| [scripts/local.mjs](../scripts/local.mjs) | Guarded full sandbox: import/start emulators, fictional create-if-missing seed, Next, immediate worker pass then 60-second interval; skip overlap; export on graceful shutdown |
| [functions/src/runSchedulingLocal.ts](../functions/src/runSchedulingLocal.ts) | **One pass then exit**, with selected store or lease cleanup, summary/issue codes and a 60-second deadline |
| [functions/src/schedulePost.ts](../functions/src/schedulePost.ts) | Cloud handler definitions; minute publication and daily lease recovery only run in cloud after a separate deployment/scheduler setup |
| Next-only / Emulator Suite alone | **No automatic scheduling clock**; Functions serve/shell is not a cron acceptance test |

The supervisor uses normal publication passes; it does not imply the daily cloud cleanup cron is emulated. Expired leases can be reclaimed by normal publication, and cleanup is available as a deliberate one-pass option. Building dependencies alone does not produce `functions/lib/runSchedulingLocal.js`; the worker must be built. The root production sandbox mode also expects an existing Next build.

### Exact local coordinates

| Setting/service | Current value |
| --- | --- |
| Project | `demo-nexus-local` |
| RTDB namespace | `demo-nexus-local-default-rtdb` |
| Application / exact `APP_ORIGIN` | `http://127.0.0.1:3012` |
| Auth / Firestore / RTDB / Storage | `127.0.0.1:9095` / `127.0.0.1:8085` / `127.0.0.1:9005` / `127.0.0.1:9195` |
| Emulator UI / hub / logging / Firestore websocket | `4015` / `4415` / `4515` / `9155`, all loopback |

Use [the local template](../.env.local.example), [firebase.json](../firebase.json) and the supervisor together. The previous generic `9000`/`8080` examples are not this sandbox's ports. `NEXUS_PORT` changes the app port and the supervisor's exact `APP_ORIGIN`, not emulator ports. Browser/CLI session mutations must use the configured Origin; the worker itself uses Admin transports, not a cookie or Origin bypass.

### One-pass runner guards and options

[localEnvironment.ts](../functions/src/scheduling/localEnvironment.ts) validates before app creation/I/O:

- Require explicit `demo-` `SCHEDULING_PROJECT_ID`, or `GCLOUD_PROJECT`/`GOOGLE_CLOUD_PROJECT` from the guarded launcher. Do not infer a real project from aliases. The full Nexus sandbox uses `demo-nexus-local` even though the standalone worker validator accepts other explicit `demo-` names.
- Require selected emulator hosts as exact loopback `host:port`, without scheme. Missing/remote hosts fail closed. Cleanup requires only RTDB.
- Default namespace is `<demo-project>-default-rtdb`; `SCHEDULING_DATABASE_NAMESPACE` may select exactly `<demo-project>` instead. The app and worker must use the same namespace or an apparently empty queue can be legitimate but misleading.
- Reject `GOOGLE_APPLICATION_CREDENTIALS`. The standalone validator does not discover service-account files or infer original `FIREBASE_CONFIG`; explicit options initialize the demo app. The root one-pass alias loads the ignored local environment, while the supervisor supplies its validated values and removes credential-file/FIREBASE_CONFIG settings.
- Support `--store=all` (default), `--store=rtdb`, `--store=firestore`, `--cleanup` and `--help`. Firestore-only cleanup is invalid because it has no lease to recover.
- Print counts/issue codes, never post payloads or lease tokens. Partial failures/invalid configuration exit nonzero. Invalid retained jobs are visible in summary counts, not silently deleted. The 60-second deadline prevents an absent emulator hanging a manual pass forever.

### Smoke contract, not a new execution claim

With fictional fixtures only: create due/future/invalid RTDB schedules and native-Timestamp Firestore schedules; run a pass; verify only due work publishes; replay and ensure no second RTDB effect/counter reset or changed Firestore publication time; test expired-lease recovery while retaining old unleased work. [runtime-emulator.test.mjs](../tests/runtime-emulator.test.mjs) contains real worker transport/replay assertions. Offline fakes test more failure/race paths but do not replace native transport evidence.

## Security and rollout state

| Earlier rollout prerequisite | Current state | Still required / caveat |
| --- | --- | --- |
| Disable both browser publishers | **Done in source:** both return null | Do not re-enable a checker that ignores fencing/receipts |
| Guard scheduler metadata and receipts | **Implemented:** surviving client queue records reject `_scheduler`, `processing`, `processingStarted`, `processingError`; `_scheduling_receipts` has no client grant | New denial test awaits execution. Authorized cancellation/manual author/moderator operations remain; not every status transition is worker-only. |
| Preserve plaintext controls and native timestamps | **Done for new writes** through the pass-through compatibility helper | Explicitly migrate historical encoded query fields/malformed values; do not loosen worker validation to hide them |
| Add root build/test/runner aliases and recurring local invocation | **Implemented** in package scripts/supervisor | Compiled worker must exist; no automatic cloud deployment |
| Build correct artifact before Functions deployment | Still a deployment prerequisite | Current firebase.json has a Functions source entry but no automatic predeploy build hook; ensure compiled `lib` matches source in any future authorized deployment |

The repaired session/rules chain authorizes creation; it does not make arbitrary client content, attachments or timing trustworthy. Forum/file confidentiality, claim revocation, domain validation and task-mirror consistency remain outside the scheduler repair. See [DATABASE-SECURITY](./DATABASE-SECURITY.md).

## Deployment and operational limits

No deployment was performed. A future authorized deployment needs an operator-owned Firebase project, appropriate Functions/Cloud Scheduler services/billing, intended RTDB URL/default Firestore database, reviewed rules/IAM and a runtime service account with only necessary privileges. Use runtime ADC rather than checked-in keys. Preserve the build-source relationship; do not deploy a stale ignored `lib` artifact.

Retained cloud schedules/settings:

- `publishScheduledPosts`: every minute, UTC.
- `cleanupScheduledPosts`: daily at 00:00 UTC, **05:30 Asia/Calcutta**.
- Both: `us-central1`, 120-second timeout, concurrency one, at most one instance per handler, three scheduler retry attempts, 60-second minimum / one-hour maximum backoff window.

Correctness comes from transactions/tokens/receipts, **not** instance limits. Daily cleanup and minute publication can overlap under the protocol. Retry opportunity is not a publication deadline: progress requires continuing ticks, available databases, valid input and working permissions.

No email/notification delivery, attachment upload, private-audience redesign, complete author-revocation policy, historical duplicate repair, dead-letter purge or cross-database side effect is provided. Watch failed/invalid counts and retained retry metadata. Malformed schedules/leases, identity conflicts, root contention, missing indexes or unavailable stores require intervention; the worker favors retained work over destructive cleanup. Full RTDB scans/root CAS and scans of all plaintext Firestore schedules need redesign for large queues.

## Verification checkpoint

Use [VERIFICATION](./VERIFICATION.md) for exact current versions, test counts and evidence. Counts belong to their individual commands, not an invented sum of unique cases.

- Offline worker tests use injected clocks and transactional stores; [offline-only preload](../functions/test/support/offline-only.cjs) blocks socket/TLS/fetch access. Sources: [RTDB tests](../functions/test/scheduling.rtdb.test.cjs), [Firestore tests](../functions/test/scheduling.firestore.test.cjs), [runtime/adapter tests](../functions/test/scheduling.runtime.test.cjs), [fixtures](../functions/test/support/fakes.cjs).
- They cover due/future/invalid input, historical encoding, leases/fencing, backoff, lost acknowledgements, durable receipts/conflicts, non-destructive cleanup, reschedule/cancel/delete races, paging, partial failures and runner guards. Native adapter coverage includes the root `/` regression.
- Real RTDB and Firestore scheduling transport/replay checks pass in the combined local-emulator suite.
- The client scheduler-lease/receipt-forgery denial test has also passed against the actual emulator rules. The earlier provider-debug GET mismatch was corrected and rerun.
- The application production build passes. Browser results and unresolved dependency/production gaps are recorded in VERIFICATION, not inferred from worker tests.

No original live service, cloud execution, production IAM/load/latency validation, deployment or schema migration is claimed. Upstream history retains past credential exposures and no license file is present; credentials/rights are separate operator responsibilities.

## Firebase references

- [Admin RTDB writes and transactions](https://firebase.google.com/docs/database/admin/save-data)
- [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Scheduled functions and overlapping invocation](https://firebase.google.com/docs/functions/schedule-functions)
- [Local Emulator Suite](https://firebase.google.com/docs/emulator-suite)
- [RTDB rules semantics](https://firebase.google.com/docs/reference/security/database)
- [Firebase CLI and predeploy hooks](https://firebase.google.com/docs/cli)
