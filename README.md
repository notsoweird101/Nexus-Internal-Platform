# Nexus — runnable local fork and engineering guide

Nexus is an internal operations application built around **Next.js, React, Firebase Authentication, Firestore, Realtime Database, and Cloud Storage**. It combines task boards, teams, two generations of forums, evaluation dashboards, user administration, and training reference material.

This fork preserves [adi-alt/Nexus-Internal-Platform](https://github.com/adi-alt/Nexus-Internal-Platform) and its history. The repair branch adds an isolated, reproducible local environment and an evidence-based explanation of the code. **It is not a claim that every feature in the original presentation is implemented or production-ready.**

- Your fork: <https://github.com/notsoweird101/Nexus-Internal-Platform>
- Repair branch: `fix/local-runtime-and-system-guide`
- Original baseline: `d7e1518` — `team section update`
- Verification and explicit limits: [docs/VERIFICATION.md](docs/VERIFICATION.md)

## Start here

| What you want | Read |
|---|---|
| Run it on your computer | [Quick start below](#quick-start) |
| Understand the complete file structure and reading order | [CODEBASE.md](docs/CODEBASE.md) |
| Understand how requests, identity, data and background jobs flow | [SYSTEM-DESIGN.md](docs/SYSTEM-DESIGN.md) |
| Explain *why* this design, its alternatives, and interview questions | [TRADEOFFS.md](docs/TRADEOFFS.md) |
| See what was broken and what changed in this fork | [REPAIRS.md](docs/REPAIRS.md) |
| Understand database permissions and remaining security gaps | [DATABASE-SECURITY.md](docs/DATABASE-SECURITY.md) |
| Configure your own external services | [INTEGRATIONS.md](docs/INTEGRATIONS.md) |
| Understand scheduled publication, retries and idempotency | [SCHEDULING.md](docs/SCHEDULING.md) |
| Check tests actually executed, not aspirational claims | [VERIFICATION.md](docs/VERIFICATION.md) |

## Quick start

### Prerequisites

- **Node.js 22.18+ or 24.x**, npm, and Git. The cloud-functions deployment target remains Node 22.
- **Java 21 or later** for the Firebase emulators. Java 21 LTS is recommended.
- Internet access for the initial dependency/emulator downloads; no Firebase account, billing project, Google login, or enterprise credentials are needed for the local sandbox.
- Keep the emulator services on loopback. Do not publish their ports or use the demo configuration on a public server.

```sh
git clone https://github.com/notsoweird101/Nexus-Internal-Platform.git
cd Nexus-Internal-Platform
git switch fix/local-runtime-and-system-guide

npm ci --ignore-scripts
npm --prefix functions ci --ignore-scripts
npm run setup:local
npm run functions:build
npm run build
npm run local:production
```

Open **<http://127.0.0.1:3012>**. Select **Explore as administrator** or **Explore as team member**.

The production-build sandbox avoids repeated development compilation of this large codebase. For editing with hot reload, use `npm run local` instead. Do not run both simultaneously. `npm run dev` starts only Next.js; it does **not** start Firebase or seed data.

### What the local runner actually does

1. Creates an ignored `.env.local` only if absent, with a random session-encryption secret. It refuses an existing non-demo configuration rather than overwriting it.
2. Verifies the application and emulator ports are free; it never stops an unrelated process.
3. Starts Auth, Firestore, RTDB and Storage emulators for the non-live project **`demo-nexus-local`**.
4. Restores a previous local export when available.
5. Creates missing **fictional** accounts, a board with three lists/tasks, a team, both forum schemas, and example evaluation metrics. Replaying the seed does not overwrite existing local records.
6. Starts Next.js and the same Admin-SDK publishing worker used by the cloud-functions implementation. The local runner invokes it once per minute; Firebase emulators do not run cloud cron automatically.
7. On a graceful **Ctrl+C**, exports local data to ignored `.nexus/emulator-data/` for the next run. A forced kill/power loss is not a durable database backup.

The app displays a **LOCAL SANDBOX · FICTIONAL DATA** badge. These accounts are not real employees:

| Account | Email | Role |
|---|---|---|
| Alex Morgan | `admin@example.test` | Administrator |
| Sam Rivera | `member@example.test` | In-House Team |
| Taylor Chen | `lead@example.test` | In-House Team TL |

All have the public, emulator-only password `NexusLocalOnly!2026`. This is fixture data, **not a production credential**. The two visible buttons perform real emulator sign-in and a verified server-session exchange; they do not bypass authorization.

### Local ports

| Service | Address |
|---|---|
| Application | <http://127.0.0.1:3012> |
| Emulator UI | <http://127.0.0.1:4015> |
| Auth | `127.0.0.1:9095` |
| Firestore | `127.0.0.1:8085` |
| Realtime Database | `127.0.0.1:9005` |
| Storage | `127.0.0.1:9195` |
| Emulator hub / logging / Firestore websocket | `4415` / `4515` / `9155` |

The browser origin matters for CSRF checks. Use **127.0.0.1**, not an interchangeable `localhost` URL. To change the application port, set `NEXUS_PORT`; align your browser-test origin too. Emulator port changes must match `firebase.json` and both client/server environment values.

## What exists — and what does not

| Area | Actual implementation / boundary |
|---|---|
| Identity | Firebase sign-in → verified email/invitation → server-issued claims and encrypted HttpOnly session. Server roles are not accepted from browser payloads. |
| Boards | Firestore boards/lists/tasks, assignments, completion history, comments and analytics. Canonical detail URL is `/boards?boardId=...`; `/boards/:id` redirects there. |
| Teams | Team directory, membership, representative, linked task boards, evaluations and allocation views. Mirror writes are not a fully transactional workflow engine. |
| Forums | `/forums` is the legacy RTDB implementation; `/forumshift1` is the newer Firestore implementation. They are separate data models, not automatically synchronized. |
| Evaluations | Dashboards visualize imported/stored measurements; Nexus is not itself an evaluation-execution engine. Seeded measurements are fictional. |
| Data Progression | Distribution/aggregation dashboards over imported Firestore data. No automatic production ingestion is implied. |
| User administration | Invitations and role/profile records. Saving an invitation is distinct from email delivery; the UI reports disabled/failed email honestly. |
| External services | Zoho, Metabase, SMTP and YouTube metadata are **off by default**. APIs return explicit disabled errors. Use your own accounts to enable them. |
| Training | Primarily a reference handbook. No complete per-user LMS progression system is established by this repair. |
| Attendance | **Not implemented upstream.** The page now states that clearly instead of showing a fake progress bar. |
| Redis / microservices | **Not implemented.** This is a modular Next.js application with Firebase services, not the Redis-backed architecture claimed in parts of the presentation. |

The original [POC presentation](Nexus_POC_Presentation.md) remains as historical material, **not an acceptance specification or proof of deployed features**.

## Test commands

```sh
npm run typecheck
npm test                       # offline policy/API/rules checks; live suites skip intentionally
npm run test:scheduling        # builds functions, then tests workers with network blocked
npm run build
```

With the local sandbox running in another terminal:

```sh
npm run test:emulator           # real rules + Auth/session/worker transport, fictional fixtures only
npx playwright install chromium
npm run test:e2e                # real browser interactions; local origin only
```

See [VERIFICATION.md](docs/VERIFICATION.md) for the exact executed results, any failing or skipped checks, tested browser scope, and dependency audit. Historical Jest tests under `src/dump` and the old header test are not silently counted as executed by the new Node test suite.

## Configure a real deployment

The sandbox is **not** a public deployment. Before hosting:

1. Create your own Firebase project and configure its Auth providers/authorized domains, Firestore, RTDB and Storage. Never reuse the upstream company's project or credentials.
2. Use `.env.example`, supply an exact HTTPS `APP_ORIGIN`, a strong `SESSION_SECRET`, the public Firebase web configuration, and server-only Admin SDK credentials or Application Default Credentials. Set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` and remove every emulator host variable.
3. Provision a verified Auth user and a unique lowercase-email invitation in `invitedUsers` using trusted administration. The seed scripts explicitly refuse live projects.
4. Review the [security limitations](docs/DATABASE-SECURITY.md), dependency audit, role-claim synchronization/revocation, confidential forum/file design and rate limiting. The local tests do not certify production security.
5. Deploy reviewed Firebase rules/indexes and separately deploy Functions if scheduled posting is required. Run real provider and authorization acceptance tests against your own staging project before production.
6. Configure optional integrations according to [INTEGRATIONS.md](docs/INTEGRATIONS.md). Their live-provider behavior was not verified using the original operator's credentials.

`NEXT_PUBLIC_*` values are bundled at build time; rebuild when changing them. Never put Admin private keys, session secrets, SMTP passwords or Zoho refresh tokens behind a `NEXT_PUBLIC_` prefix.

## Attribution and sensitive history

The upstream repository did not contain a license file when copied. This fork preserves attribution and adds **no invented license or ownership claim**. Public source visibility is not a blanket permission for commercial redistribution; resolve rights with the original author before reuse beyond permitted platform forking.

Hard-coded integration credentials were present in the public baseline. They were removed from the repaired runtime source and were **not used**. A faithful fork retains historical commits: removing a value from the newest tree does **not** remove it from history or revoke it. The original service operator must rotate/revoke exposed credentials. No history rewrite or live-system change was performed.
