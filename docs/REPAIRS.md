# Repair log: what changed, why, and what remains

This document describes the repair branch against upstream commit `d7e1518`. It is a change explanation, not a claim that the entire inherited application was redesigned. For executed acceptance results, use [VERIFICATION.md](VERIFICATION.md).

## 1. Reproducible ownership and setup

- Created a GitHub fork under `notsoweird101`, preserving upstream history and attribution. `origin` points to the fork and `upstream` to the original.
- Kept changes on `fix/local-runtime-and-system-guide`; no default-branch push, force-push, history rewrite or live Firebase deployment was needed.
- Added a root ignore policy for credentials, dependency directories, builds, emulator data and test artifacts.
- Added separate local/live environment templates. Client Firebase initialization no longer contains the original operator's project configuration.
- Added a loopback-only Firebase Emulator Suite configuration, guarded setup/seed/runner scripts, create-if-missing fictional data, and explicit integration-off defaults.
- Added a random per-install session secret. It is stored only in ignored `.env.local`; there is no universal production fallback secret.

**Why a real emulator rather than browser mocks?** The same Firebase client calls, authorization rules, listeners and database write formats execute locally. A mock UI could hide mismatches between custom application IDs and Firebase Auth UIDs, bad rules, or invalid transactions. Emulators still do not establish production index, latency, quota, provider, cloud-IAM or billing behavior.

## 2. Identity and session authority

### Before

The session endpoint verified a Firebase token but then accepted `userData.userId`, `userType` and `access` from the browser. Session-update accepted requested role changes. Authentication proved an identity; it did not justify granting the role supplied by that identity. Client login scanned the full invitation directory before it had trusted membership claims.

### After

1. The browser signs in through Firebase. Local buttons use real Auth-emulator accounts; live mode retains Google sign-in.
2. `POST /api/session` checks exact `APP_ORIGIN`, verifies the ID token and verified email, finds one active invitation by canonical email, and atomically binds its application ID to the Firebase UID.
3. The server derives role/access/name from that record, issues trusted `nexusUserId`, `nexusRole`, `nexusAccess`, `nexusEnabled` custom claims, and saves the HttpOnly encrypted session.
4. The browser forces an ID-token refresh **before** mounting business-data providers.
5. Server authorization rereads the invitation and Firebase account; arbitrary client role payloads are ignored. Session-update is a trusted refresh, not a role-edit API.
6. Cookie and logical expiry now both use 24 hours. Logout is a same-origin mutation that destroys the session cookie and clears application caches.

**Two bugs caught by real transport tests:** Next's normalized internal request origin did not equal the externally used loopback origin, so configuration now provides an explicit `APP_ORIGIN`; RTDB initially called a transaction reducer with a null local cache after an indexed query, so the reducer now proposes a safe no-op null and allows the server compare-and-swap retry, without resurrecting a deleted invitation.

**Remaining boundary:** live server checks and refreshing/clearing claims during session checks do not automatically synchronize every direct invitation edit to Firebase Auth. An already issued token and offline data can outlive a role edit. See [database security](DATABASE-SECURITY.md) before production; a complete trusted claim-revocation lifecycle is still required.

## 3. Real data authorization

Authentication alone is no longer the database permission policy.

- Database rules use server-issued application-ID claims rather than incorrectly comparing Firebase UID with invitation keys.
- Ordinary users cannot write their role/access/permission records or replace the invitation directory. Self-editable profile/presence fields are explicitly named.
- RTDB administrative writes also check the live invitation, including disabled state and role, rather than trusting a stale admin claim alone.
- Firestore board and nested task/comment access checks membership/creator, and protects immutable provenance fields. Team-task mirrors must not become a route around a linked board's permissions.
- Global configuration changes are admin-write; unknown roots/subcollections deny by default.
- Storage has explicit upload layouts, size/type constraints and owner/admin deletion rules. A real-emulator overwrite test exposed the need for `resource == null` on create permissions; this is now explicit.
- Scheduler lease/control fields and durable receipts are not client-writable.

**Not solved by this repair:** private forum audience partitions, private token-bearing attachment downloads, a full per-field domain model, last-admin/unique-invitation management, rate limiting, malware scanning, and immediate cross-service revocation. The rules guide explains broad internal visibility that remains. Do not equate a client `PermissionGate` with server authorization.

## 4. External integrations

Repaired integration routes remove hard-coded passwords, tokens and tenant configuration; use server-only environment settings; validate input; enforce live API authorization; bound provider requests; and avoid returning secret-bearing provider errors.

- The raw Zoho token endpoint and provider debug endpoint are retired.
- SMTP invitations, Zoho employee creation, Metabase import/query and YouTube metadata are opt-in, not automatic startup side effects.
- Disabled integrations return an explicit unavailable response instead of invented successful data.
- Users invitation UI distinguishes “record saved” from “email sent.” A disabled SMTP integration no longer silently appears to have delivered mail.
- Stale `/analytics/api/metabase` and evaluation navigation links now use the real `/Evals` route.

Provider credentials were never exercised against the original company's systems. Removing current literals does not erase historical commits or revoke the original secrets. [INTEGRATIONS.md](INTEGRATIONS.md) documents configuration and live acceptance still needed.

## 5. Scheduled posting

The old worker imported the client Database SDK despite using an Admin app, and could delete queued posts after a failed publication. Multiple browser tabs also attempted background publishing, with fresh timestamp IDs and unsafe deletion.

The repaired worker:

- Uses Admin SDK transports and exports the existing scheduled handlers.
- Claims RTDB work using leases, uses deterministic destination identity, and fences publication with an atomic root compare-and-swap that commits destination, durable receipt and source removal together.
- Retains source data after failure and retries with backoff; cleanup recovers expired leases instead of deleting old unpublished work.
- Publishes the current Firestore schedule schema through document transactions.
- Replaces both browser publishers with no-op compatibility components. Only the trusted worker publishes automatically.
- Runs locally once per minute through the sandbox runner, independently of browser tabs.

An offline adapter stub originally accepted `ref('')`, but the real RTDB SDK rejects it. The adapter and regression test now translate the worker's root-path sentinel into `ref('/')`. This is an example of why mocked unit passes are not transport verification.

The root RTDB transaction is deliberately correctness-first, not a high-throughput queue. It contends on the full database; migrate scheduling to co-located documents or a dedicated queue before high write volume. [SCHEDULING.md](SCHEDULING.md) covers crash/retry semantics and limits.

## 6. Canonical data, navigation and UI

- The old `encryption.ts` encoded strings as `FB_` base64/URI data. That was reversible obfuscation, not encryption, and it damaged author IDs, query fields and Firebase Timestamp objects.
- New writes remain canonical; legacy `FB_` text is still readable, and SDK/date/file objects retain their prototypes. Existing live encoded records would need a separate trusted migration; none was run.
- The actual Next request gate now lives at `src/proxy.ts` for Next 16, rather than an ignored `src/app/middleware.ts` file. It validates the encrypted cookie without making a recursive HTTP call to its own API. APIs/Firebase rules remain the authoritative boundary.
- Client permissions initialize from the authoritative session without waiting for a full-directory fetch. Missing roles never become admin defaults, and a timeout never becomes access granted.
- `/boards/:id` redirects to the implemented query-driven board view, avoiding a second duplicated provider tree.
- The Attendance page now states that the feature is unimplemented. The old animated 0–100% bar did not represent work occurring on a server.
- Firestore persistent disk caching is off by default, and application caches are cleared at sign-in/logout. This reduces shared-workstation leakage but does not replace a complete offline-data retention/revocation design.
- Stored board comments now pass through DOMPurify before HTML rendering; a real browser fixture checks script/event-handler rejection. The old session-diagnostics page is retired with HTTP 404 and no cookie/session dump.
- The root template is provider-independent for Next's standalone error routes. Legacy Redux modals live inside ClientLayout's providers, and a standalone global-error page provides recovery. Conditional-hook defects in the dashboard, permission gate, modal wrappers and query helpers were repaired rather than disabling the lint rule.
- Browser acceptance caught an eagerly loaded Google Auth popup/redirect script on mobile. Emulator-only Auth initialization now omits that resolver; live Google sign-in retains it. The mobile header keeps the account menu on screen and makes the central navigation horizontally scrollable. Incorrect forum breadcrumbs no longer prefetch a nonexistent route.

## 7. Framework and verification infrastructure

The baseline pinned Next 14 through its lockfile. The repair moves to **Next 16.4.6** and updates high-risk image, PDF-export and mail dependencies, while applying compatible dependency updates. React 18 is retained for inherited UI compatibility; Next 16 supports it with a deprecation warning, so React 19 remains a planned migration rather than a hidden assumption.

- `next build --webpack` makes the existing Webpack configuration explicit; Next 16 defaults to Turbopack otherwise.
- Build concurrency is bounded for small local machines. Production builds remove routine console logs but retain warnings/errors.
- Added offline policy/API/rules tests, worker tests with network blocked, real-emulator identity/authorization/worker tests, and browser workflow checks.
- Existing legacy tests are preserved but not falsely counted as run by the new suite.
- Initial hot-reload browser exploration hit slow compilation/chunk timeouts on the shared host. Compiled-production acceptance is tracked separately; neither a page screenshot nor a successful TypeScript check is substituted for a failed browser flow.

Version/security references: [Next support policy](https://nextjs.org/support-policy), [Next 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16). Exact installed versions and remaining audit findings belong in [VERIFICATION.md](VERIFICATION.md), not a blanket “all dependencies secure” claim.

## 8. What this repair intentionally does not do

It does not deploy public infrastructure, configure or bill cloud accounts, contact the upstream operator, rotate credentials owned by someone else, rewrite repository history, merge the repair branch, build a new Attendance/LMS product, invent Redis, normalize all data stores into SQL, or certify the inherited application for production. The design guides identify those choices and their tradeoffs rather than presenting speculative work as completed.
