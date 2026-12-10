# Server integrations: disabled by default

[Run locally](../README.md) · [System design](./SYSTEM-DESIGN.md) · [Security boundaries](./DATABASE-SECURITY.md) · [Repairs](./REPAIRS.md) · [Verification](./VERIFICATION.md)

## Scope and current status

**Reconciled 1 December 2026 (Asia/Calcutta).** **Baseline** refers to upstream `d7e1518`; **current repair** refers to the inspected guarded adapters, session/rules changes and corrected UI callers. This document preserves the detailed contracts/configuration reference, not just a changelog. Local links open current source.

SMTP invitations, Metabase queries/imports, Zoho employee creation and YouTube metadata are **opt-in server integrations**. None needs to be enabled to run the fictional Firebase-emulator demo (`demo-nexus-local`). Unset flags, including in production, mean disabled; possessing credentials alone does not enable an adapter. No original organisation account, endpoint or credential is a default.

The repair removed embedded integration credentials/tenant URLs from these runtime adapters. It does **not** revoke credentials retained in upstream Git history, secure every direct Firebase/browser path, or certify production. Previously exposed credentials must be rotated by their owner; none was tested or reused. No original live service was accessed. The fork retains history and no license file is present; neither source visibility nor this repair invents permission for unrestricted reuse.

The raw Zoho-token endpoint and write-probing provider debug endpoint are permanently retired. **Both GET and POST on `/api/simple-zoho-test` return `410`**; GET aliases POST. The separate `/debug-session` diagnostic page is also retired: the proxy returns HTTP 404 and its page no longer renders session/cookie details.

The combined real-emulator suite, including retired endpoints and scheduler-field denial, has been executed successfully. Production builds and browser checks are recorded separately in [VERIFICATION](./VERIFICATION.md). Live-provider execution remains unverified; mocked provider tests are not proof of SMTP delivery or a working enterprise account.

**Scope of “off”:** these flags govern the named server adapters. They are not an egress firewall for inherited browser Microlink previews, embedded media or remote assets. The fictional seeded board disables link previews; see the [wider architecture](./SYSTEM-DESIGN.md#current-repair-architecture) before handling confidential URLs.

## Contents

- [Request and authorization design](#request-and-authorization-design)
- [Endpoint contracts](#endpoint-contracts)
- [Complete integration environment reference](#complete-integration-environment-reference)
- [Production activation checklist and known limitations](#production-activation-checklist-and-known-limitations)
- [Verification boundaries](#verification-boundaries)

## Request and authorization design

```text
request → getSession() with live invitation/Auth revalidation
        → exact APP_ORIGIN check for mutations → live invitation lookup
        → database role/status/access check → explicit integration opt-in
        → bounded input/configuration validation → server provider adapter
        → minimal no-store JSON response
```

Input validation may precede the opt-in check, but every active endpoint authenticates and authorizes before provider access or Firestore writes.

The shared [api-guard.ts](../src/app/lib/api-guard.ts) uses [getSession()](../src/app/lib/get-session.ts) and reads:

```text
initializeFirebaseAdmin().database().ref('invitedUsers/' + session.userId).get()
```

No client permission store, submitted `userType`, submitted `access`, or cookie role authorizes a privileged action. The live record is re-read on each request; the guard does not cache invitations or fall back to the cookie when the database is unavailable.

Required conditions:

- The signed session must be logged in, unexpired, have a valid email, and have a `userId` of 1–128 ASCII letters, digits, `_` or `-` (never a database path).
- Its email must match the invitation email, case-insensitively.
- Invitation `status` must be exactly `Invited` or `Joined`, and `access` exactly `Forum` or `Trainee`. Missing/unknown values, including the old seed's `Pending`, fail closed. `enabled: false` or `disabled: true` also deny access.
- Privileged endpoints additionally require `access: "Forum"` and the database administrator type. The canonical role is `ADMIN`; the existing permission matrix's legacy `General Agents`/`generalagents` admin aliases are retained, case-insensitively. Team leads are **not** global administrators.
- Other recognized roles are `Domain Expert`, `In-House Team`, `Agent Trainer`, and each of their ` TL` variants. They may use metadata, but not the privileged integrations.

Role names are based on [user.types.ts](../src/app/types/user.types.ts) and [permissions-matrix.ts](../src/app/config/permissions-matrix.ts); do not infer a separate permissions utility from older notes.

**Baseline prerequisite, now implemented:** the old RTDB policy let authenticated users rewrite `invitedUsers`, undermining any endpoint that trusted that directory. Current [RTDB rules](../database.rules.json) limit privileged invitation fields to live ADMIN/server authority and ordinary profiles to named self-safe leaves. Current [session identity](../src/app/lib/session-identity.ts) verifies the Firebase token/verified email, resolves one active lowercase-email invitation and atomically binds its app ID to UID; request-body roles/app IDs are ignored.

The complete browser flow is **real Auth → authoritative invitation binding → trusted custom claims → encrypted HttpOnly cookie → forced ID-token refresh before business providers**. [Session configuration](../src/app/lib/session-config.ts) aligns cookie TTL/maxAge and initial logical expiry at **24 hours**; trusted refresh retains the original deadline. Local buttons use real Auth-emulator accounts, not a bypass. A Firebase token alone or a UI role is not platform admission.

**Remaining authority boundary:** server requests revalidate invitation/Auth state and synchronize/clear claims when reached. Direct invitation edits are not automatically synchronized to Auth, and Firestore/Storage cannot consult live RTDB invitations. This is not immediate cross-service revocation. UI/proxy gates and synchronous session-derived permission initialization remain UX, while live API checks and database rules enforce access. See [revocation limits](./DATABASE-SECURITY.md#no-promise-of-immediate-revocation).

### CSRF policy

Every active POST requires `Origin` to equal configured **`APP_ORIGIN` exactly** and rejects `Sec-Fetch-Site: cross-site`. An absent Origin, `Origin: null`, different port/scheme/host, or trailing slash/path is not accepted as equivalent. Current code falls back to `request.nextUrl.origin` only if `APP_ORIGIN` is unset; supported setups explicitly supply the external origin because Next's normalized internal request origin caused a real local mismatch.

The exact default is **`APP_ORIGIN=http://127.0.0.1:3012`**, without a trailing slash, for `demo-nexus-local`. The local supervisor updates it with `NEXUS_PORT`; `localhost` is not interchangeable. Production must set its own exact HTTPS public origin. This applies to CLI/server callers too: provide the correct Origin alongside a legitimate session. No missing-header “non-browser” exception, Referer fallback or forwarded-header bypass exists. Do not disable the check to hide a deployment-origin mismatch.

The two retired endpoints never perform a mutation or lookup and always return the same `410` response; they do not need a session or Origin.

## Endpoint contracts

All active endpoints run in the Node runtime. Responses use `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. The table describes successful contracts, not simulated defaults.

| Endpoint | Session / live role | Input and actual success | Disabled/local behavior |
| --- | --- | --- | --- |
| `POST /api/sendEmail` | Forum administrator + Origin | `{email, access: "Forum" \| "Trainee", userType?}` → `{message: "Invitation email sent successfully!"}` only after SMTP accepts the recipient. `userType` is ignored; `access` only chooses the template. | Authorized valid request: `503`; no SMTP connection or pretend delivery. |
| `POST /api/import-metabase` | Forum administrator + Origin | No body required or used. URL and `work_sessions` destination are server-controlled. → `{success: true, imported, message}` after confirmed batch commits. | `503`; no CSV fetch or Firestore writes. |
| `POST /Evals/api/metabase` | Forum administrator + Origin | `{questionId}` restricted to the server allowlist → `{data: {rows, cols}}`. `{testConnection: true}` → `{connected: true, message}` only after provider authentication. | `503`; no Metabase login/query. |
| `GET /Evals/api/metabase` | Forum administrator | Informational `{message}` only; never URL, username, configuration or session token. Does not test the provider connection. | `503` when disabled/unconfigured; anonymous calls get `401`, not diagnostics. |
| `POST /api/create-complete-zoho-employee` | Forum administrator + Origin | `{employeeData: {email, firstName, lastName?, employeeId?}}` → `{success: true, message, employeeId, method, totalAttempts: 1}` only with a confirmed provider record ID. | `503`; no OAuth refresh or employee write. |
| `GET /api/youtube-metadata?url=…` | Any recognized, active invited user with Forum or Trainee access | Valid HTTPS YouTube URL → `{title, author, thumbnailUrl}` from real oEmbed metadata. | `503`; no YouTube request. Anonymous calls get `401`. |
| `GET /api/get-zoho-token` | None: permanently retired | Constant `{success: false, code: "ENDPOINT_RETIRED", message}` with `410`. No Firestore/config/session read. | Always `410`, including with flags/credentials set. |
| `POST /api/simple-zoho-test`, `GET /api/simple-zoho-test` | None: permanently retired | Constant `410`; GET aliases POST. No employee probes, auth/config lookups or diagnostic dumps. | Always `410`; verified by local API acceptance. |

Only the listed methods are implemented; Next handles other methods as unsupported.

Source map: [SMTP](../src/app/api/sendEmail/route.ts), [CSV import](../src/app/api/import-metabase/route.ts), [Evals Metabase](../src/app/Evals/api/metabase/route.ts), [employee API](../src/app/api/create-complete-zoho-employee/route.ts), [YouTube](../src/app/api/youtube-metadata/route.ts), [retired token](../src/app/api/get-zoho-token/route.ts), [retired debug GET/POST](../src/app/api/simple-zoho-test/route.ts). Shared helpers: [integration-runtime](../src/app/lib/integration-runtime.ts), [integration-metabase](../src/app/lib/integration-metabase.ts), [zoho-auth](../src/app/lib/zoho-auth.ts).

### Error contracts and limits

Active API errors are `{success: false, error, message, code}`. `error` and `message` are deliberate public text, not original exceptions. Retired endpoints use the smaller constant response described above.

- `401`: missing/expired/invalid session.
- `403`: wrong Origin, inactive/mismatched/unprivileged invitation, or non-allowlisted question.
- `400`: invalid input/JSON. `415`: non-JSON content type. `413`: JSON body over **16 KiB**. `408`: JSON-body deadline.
- `503`: integration disabled/missing/invalid configuration, authorization unavailable, or a failed import commit. Missing-environment errors name variables, never values.
- `502`: failed/malformed/oversized provider response, unaccepted mail, or unconfirmed Zoho creation. HTTP 200 by itself is not sufficient for Zoho success.
- `504`: provider/email/import confirmation timeout. Check whether a write actually completed **before** retrying.
- `500`: unexpected failure, with generic text only.

There are no raw provider bodies, stacks, request headers, tokens, passwords, tenant usernames or configured URLs in error responses or owned-route console logs. Metabase forwards only the needed rows/columns, not arbitrary upstream metadata. OAuth tokens and Metabase session tokens live only in server request memory; they are neither persisted nor returned to the browser. These helpers use `import 'server-only'` to prevent client imports.

HTTP timeouts are **10 seconds per request**, covering both headers and response body, with abort/cancellation. Requests use `redirect: 'error'` and `cache: 'no-store'`; there are no automatic retries. JSON input streams have a 10-second deadline and are cancelled on expiry. Provider bodies are bounded to **2 MiB**, or **64 KiB** for OAuth/authentication, Zoho insert and YouTube responses. RTDB authorization and each Firestore commit have 10-second confirmation deadlines. SMTP has connection/greeting/socket/DNS timeouts plus a 10-second send-confirmation deadline and transport cleanup.

Firebase/SMTP write deadlines are not transactional cancellation guarantees: the remote operation may finish after the caller times out. A multi-step request has more than one deadline; these are not a single whole-job budget. Set hosting time budgets accordingly. Import batches and employee creation must not be blindly retried.

## Complete integration environment reference

All names below are **server-only**, never `NEXT_PUBLIC_*`. Keep values in the deployment secret manager or an ignored local environment file, not source control, Firestore-readable token documents, client state or request bodies. No credential variable has a fallback value.

Shared runtime settings are documented in [.env.example](../.env.example), [.env.local.example](../.env.local.example) and [README](../README.md#configure-a-real-deployment). `APP_ORIGIN` and `SESSION_SECRET` are server-only too. Public Firebase web settings are a separate `NEXT_PUBLIC_*` surface; never put Admin/provider/session secrets there. The local Auth/Firestore/RTDB/Storage ports are **9095 / 8085 / 9005 / 9195**, with application **3012**, UI **4015**, hub **4415**, logging **4515** and Firestore websocket **9155**, all loopback. See [local ports](../README.md#local-ports).

For the emulator demo, leave all integration values unset, or explicitly use:

```dotenv
EMAIL_ENABLED=false
METABASE_ENABLED=false
METABASE_IMPORT_ENABLED=false
ZOHO_ENABLED=false
YOUTUBE_METADATA_ENABLED=false
```

Only the exact flag value `true` enables an integration. `TRUE`, `1`, empty and unset do not.

### SMTP invitation mail

| Name | Meaning / requirement |
| --- | --- |
| `EMAIL_ENABLED` | Must be `true` to send. Default off. |
| `SMTP_HOST` | Required DNS hostname of **your own** provider, without scheme or credentials. There is no Gmail/company-account default. |
| `SMTP_PORT` | Required integer TCP port, 1–65535; normally 465 or 587 according to your provider. |
| `SMTP_SECURE` | Required literal `true` (implicit TLS, typically 465) or `false` (STARTTLS required, typically 587). `false` does **not** allow plaintext fallback. |
| `SMTP_USER` | Required dedicated sender account/service username. |
| `SMTP_PASSWORD` | Required SMTP credential/app password. Stored only in server environment. |
| `SMTP_FROM` | Required single plain mailbox address authorized by your provider, not a display-name/address list. |
| `INVITATION_FORUM_URL` | Required for Forum invitations; your HTTPS sign-in URL. No embedded URL credentials or fragment. |
| `INVITATION_TRAINING_URL` | Required for Trainee invitations; your HTTPS training sign-in URL, with the same restrictions. |

TLS certificate verification is not disabled; minimum TLS is 1.2. Files/remote content cannot be loaded by the mail template. The recipient must be one valid mailbox, not a comma-separated list or header injection. HTML link text is escaped. SMTP acceptance preserves the old API success string but is **not** proof of final inbox delivery. The API sends an invitation message; it does not create or update a Firebase invitation record.

### Metabase evaluation query

| Name | Meaning / requirement |
| --- | --- |
| `METABASE_ENABLED` | Must be `true` for query/connection-test/informational endpoints. Default off. |
| `METABASE_URL` | Required HTTPS origin of your Metabase installation. No credentials, path prefix, query or fragment; a trailing `/` is allowed. |
| `METABASE_USERNAME` | Required dedicated, least-privilege Metabase account username. |
| `METABASE_PASSWORD` | Required password for that account. |
| `METABASE_ALLOWED_QUESTION_IDS` | Required comma-separated allowlist, for example `7,8`. At most 100 positive integer IDs, each at most 10 digits; no leading zeroes. |

All five variables are required even for connection testing. The allowlist is enforced before provider authentication. Only allow cards whose full data is appropriate for administrators of this application. A fresh provider session is acquired for each POST; no long-lived module-level token cache or token logging is retained. This simplifies rotation/isolation at the cost of an additional authentication round trip and potential provider login quotas.

Query output is limited to 10,000 rows and 200 columns within the byte limit. Rows must align with the columns and contain JSON primitive values; strings are limited to 8192 characters. Column names/display names are limited to 256 characters. Rich JSON-object columns, paginated exports, arbitrary SQL and caller-supplied parameters are not implemented.

### Metabase CSV import (separate opt-in)

| Name | Meaning / requirement |
| --- | --- |
| `METABASE_IMPORT_ENABLED` | Must be `true` to import work sessions. Independent of `METABASE_ENABLED`; default off. |
| `METABASE_IMPORT_CSV_URL` | Required HTTPS CSV-export URL owned/authorized by you. No embedded user/password or fragment. A public-sharing identifier in its path/query is sensitive: protect it as a secret. Redirects are not followed. |

The CSV import does not use the query adapter's Metabase login. The request body cannot select a URL, provider credentials, collection or destination project. The configured Firebase Admin environment controls the destination; only `work_sessions` is written.

The entire CSV is parsed and validated **before any write**. Supported CSV features include BOM, CRLF/LF, quoted commas/newlines, and escaped quotes. Time-field values themselves cannot contain control characters. There can be at most 5,000 data rows, 100 columns, and 1024 characters per field, within 2 MiB. Blank rows are skipped; a valid header with no data imports zero records.

Required headers (order is flexible; spaces/hyphens normalize to underscores, case-insensitively):

```csv
email_address,work_date,first_recording_time_ist,last_recording_time_ist,working_hours,total_recording_mins,total_recordings
worker@example.test,2026-11-30,09:00,17:00,8,120,4
```

- `email_address`: valid mailbox, stored lowercase.
- `work_date`: a real ISO calendar date, `YYYY-MM-DD`; also stored as `date_index`.
- First/last recording times: at most 100 characters; timezone/clock interpretation remains the export producer's responsibility.
- `working_hours`: numeric 0–24; `total_recording_mins`: numeric 0–1440; `total_recordings`: nonnegative safe integer. Invalid/blank numeric values are rejected rather than silently changed to zero.
- Duplicate email/date rows are rejected, not silently overwritten.
- Each record also receives Firebase `imported_at`.

Writes use merge batches of at most 500 documents. IDs are `date + '_' + SHA-256(lowercase email)` for repeatable, collision-resistant imports. **Migration warning:** older imports used underscore-substituted email IDs. Existing production data needs an explicit migration/deduplication decision before enabling this version, otherwise old and new IDs may coexist. This change does not delete/migrate existing records. Multiple batches are not one transaction; a later failure can leave earlier batches committed, and the error explicitly says so.

### Zoho People

| Name | Meaning / requirement |
| --- | --- |
| `ZOHO_ENABLED` | Must be `true` for employee creation. Default off. |
| `ZOHO_ACCOUNTS_URL` | Required HTTPS Accounts origin for your Zoho region, e.g. `https://accounts.zoho.in`. |
| `ZOHO_PEOPLE_URL` | Required matching HTTPS People origin, e.g. `https://people.zoho.in`. Never received from an API caller or OAuth `api_domain` response. |
| `ZOHO_CLIENT_ID` | Required server OAuth client ID belonging to your account. |
| `ZOHO_CLIENT_SECRET` | Required server OAuth client secret. |
| `ZOHO_REFRESH_TOKEN` | Required previously authorized refresh token with employee-form insertion permission for your own tenant. |

Accounts/People must use the same region; supported hostname suffixes are `com`, `in`, `eu`, `com.au`, `jp`, `ca`, `com.cn`, `sa`. No custom hosts, path prefixes, alternate ports, embedded URL credentials, queries or fragments are accepted. There is no organisation-ID default. The old unused browser authorization-code helpers and `ZOHO_REDIRECT_URI`/`ZOHO_SCOPE` settings are no longer used; obtaining/rotating a suitably scoped refresh token is a separate operator task.

The adapter POSTs form-encoded OAuth refresh fields, then performs **one** form-encoded `inputData` insertion at `/people/api/forms/json/employee/insertRecord`. It maps `firstName`, `lastName`, `email`, `employeeId` to `FirstName`, `LastName`, `EmailID`, `EmployeeID`. Names/employee ID are nonempty strings of at most 100 characters when supplied; `email` and `firstName` are required. It does not probe multiple write URLs, retry creation, create an application login, or generate a fake employee ID.

Success requires Zoho's documented `response.status: 0` and a numeric-string `response.result.pkId`. Required employee fields vary by tenant (including whether EmployeeID is auto-generated). Validate your own tenant's form/scopes in a sandbox before production; unsupported custom fields need a deliberate adapter extension, not arbitrary request passthrough.

Public documentation used to select the request/response contract (not a live tenant verification): [Adding Employees](https://www.zoho.com/people/api/adding-employees.html), [Insert Record](https://www.zoho.com/people/api/insert-records.html), [OAuth](https://www.zoho.com/people/api/oauth.html).

### YouTube metadata

| Name | Meaning / requirement |
| --- | --- |
| `YOUTUBE_METADATA_ENABLED` | Must be `true` to call the public YouTube oEmbed endpoint. Default off; no API key needed by this adapter. |

Requires exactly one `url` query parameter, at most 2048 characters, HTTPS, no embedded credentials/alternate port, and an exact hostname of `youtube.com`, `www.youtube.com`, `m.youtube.com` or `youtu.be`. Supported forms are `/watch?v=ID`, `/embed/ID`, `/shorts/ID`, `/live/ID`, or the short-host `/ID`, with an exact 11-character video ID. Only the validated ID is used to construct the fixed oEmbed request; a caller cannot turn this into a general URL proxy. Missing/failed metadata is an error, not a fabricated successful video title.

## Production activation checklist and known limitations

1. Keep flags off during emulator setup; the guarded local runner requires it. Use the [README](../README.md) fictional accounts and local Firebase configuration, not original tenant settings. Auth/session/Admin configuration is distinct from provider opt-in.
2. Preserve the now-implemented invitation write rules and identity-bound session issuer. Re-run their negative tests after changes; complete claim synchronization/revocation, unique-invitation and last-admin administration before production. Selected local passes do not prove every direct client flow.
3. Provision **your own** provider accounts. Rotate/revoke previously exposed credentials; changing source alone cannot invalidate leaked credentials or remove them from fork history. Never copy original tenant URLs or public-sharing identifiers into the new environment.
4. Add only the chosen integration's variables to server secrets, enable its flag explicitly, and restart/redeploy the server. Keep account permissions, approved cards, recipients and egress destinations minimal. Do not put secrets in a public environment prefix or readable Firebase document.
5. Configure exact HTTPS `APP_ORIGIN` and validate deployed cookie/proxy behavior in your own staging environment. Real local Next auth/session checks have been exercised, not public hosting or live providers. With operator approval, test SMTP acceptance/delivery, OAuth scopes, Zoho required fields, Metabase version/columns, quotas and CSV compatibility; those remain **unverified against live providers**.
6. Add production-grade shared rate limits, audit events without PII/secrets, operational alerting, import coordination and idempotency/delivery reconciliation as needed. This focused change does not introduce a distributed rate limiter, queue, multi-batch transaction or exactly-once external writes. A valid administrator can still initiate repeated operations.
7. Review the wider Firebase client flows/rules before deployment; securing these server routes is not a full application authorization audit.

### Caller repairs versus remaining workflow gaps

- **Resolved route mismatch:** [SettingsModal](../src/app/Evals/_components/SettingsModal.tsx) now calls `/Evals/api/metabase`; repaired navigation uses `/Evals`, not the old `/analytics` prefix. No unguarded alias is added.
- **Resolved misleading email status:** [Users](../src/app/Users/page.tsx) checks single/bulk send responses and distinguishes a saved invitation from provider email acceptance/disabled/failure. Saving and sending remain separate operations, with no durable outbox or automatic retry reconciliation.
- **Resolved seed/session mismatch:** [fictional seed](../scripts/seed-local.mjs) uses accepted `Invited`/`Joined` semantics; trusted server login performs join bookkeeping. Session fields returned for UI display are not caller authority.
- **Intentional retirement:** raw-token and provider-debug APIs have no active in-app caller found. External callers relying on returned OAuth tokens or supplied `accessToken`/`apiDomain` must use the guarded employee operation. GET on the provider-debug path is retired too, not a health check.
- **Not automatic HR synchronization:** no current Users/Teams caller demonstrates automatic Zoho provisioning. An available endpoint is not an integrated workflow, and disabling/deleting an invitation does not automatically delete provider accounts.
- **Diagnostic retirement:** [debug-session/page.tsx](../src/app/debug-session/page.tsx) no longer serializes session/cookie details; [proxy.ts](../src/proxy.ts) returns HTTP 404 for that path.

## Verification boundaries

The [integration test harness](../tests/integrations.test.ts) loads actual handlers/helpers through the existing TypeScript compiler in a VM with an explicit module allowlist. Session/Admin/SMTP/fetch use fixtures; unknown imports/network requests fail instead of reaching a real provider. It does not load host credential files. Coverage includes disabled/default opt-in behavior, anonymous/nonadmin denial, live-invitation authority, Origin, input/URL bounds, retired routes, redaction, deadlines, provider confirmation, CSV validation/batching and partial failures.

Those mocked-boundary tests are **not** real token issuance/cookie signing, Firebase rules transport, browser acceptance or live-provider tests. [Runtime emulator tests](../tests/runtime-emulator.test.mjs) separately exercise real fictional Auth → Next session/claims/API behavior; [rules tests](../tests/database-rules.test.mjs) separately exercise client data authorization. The parent observed auth/session/forgery/role-write/disable-plus-claims/logout and both scheduler transports passing individually, together with the previously executed offline rules/emulator groups.

Use [VERIFICATION](./VERIFICATION.md) for the final executed command results and remaining limitations. Initial hot-reload exploration hit chunk timeouts; the compiled application is tested separately. No public deployment or live-provider acceptance is implied.

Use [README test entry points](../README.md#test-commands) and [VERIFICATION](./VERIFICATION.md) for exact executed commands/counts, versions, audit findings and subsequent reruns, rather than copying an earlier agent's isolated totals. Current Next 16.4.6 retains React 18 with a deprecation warning, while compatible dependencies are being updated; neither those updates nor handler tests establish universal dependency security or production compatibility. No tests/package/app commands, live-provider access or deployment were performed by this documentation reconciliation.
