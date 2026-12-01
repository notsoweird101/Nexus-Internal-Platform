# Verification and release boundaries

**Date:** 1 December 2026, Asia/Calcutta (IST)

**Branch:** `fix/local-runtime-and-system-guide`

**Upstream baseline:** `d7e15187fecb5711b3b39e5953d4596959efe70b`

## Result

**The repaired application builds and runs as an isolated local Firebase sandbox.** Offline tests, actual emulator authorization/identity/worker tests, and the listed desktop/mobile-emulated browser scenarios pass. This is **not** a claim of production readiness, a public deployment, or acceptance of every inherited module.

Run it using the [README quick start](../README.md#quick-start). The application is at <http://127.0.0.1:3012>; the Emulator UI is at <http://127.0.0.1:4015>. Both are local to the computer running the supervisor.

## Executed checks

| Command/check | Observed result | What it establishes |
|---|---|---|
| Root lockfile installation and compatible dependency updates | Completed | Dependencies install on the local host; no forced major-version audit fix was used |
| `npm run typecheck` | **Pass**, including `next typegen` | Generated route types and inherited TypeScript configuration compile; this is not strict-mode certification |
| `npm run lint -- --quiet` | **Pass** | No ESLint errors after fixing conditional hooks and other error-level findings |
| Full ESLint JSON run | **0 errors, 347 warnings** | Advisory warning debt remains; it was not silently counted as resolved |
| `npm run build` | **Pass** | Next.js 16.4.6 production Webpack build, type checking, error-page generation and route tracing complete |
| `npm test` | **158 passed, 2 intentionally skipped, 0 failed** | Offline identity/encoding policy, guarded-provider mocks, and static/synthetic rules checks |
| `npm run test:scheduling` | **66 passed, 0 failed** | Functions build plus network-blocked worker/adapter/failure/race tests |
| `npm run test:emulator` | **33 passed, 0 failed, 0 skipped** | Actual local Firebase rules, real Auth → Next session/claims/API behavior, and native RTDB/Firestore publishing transport |
| `npm run test:e2e -- --repeat-each=2` | **12 passed, 0 failed** | All **six scenarios repeated twice**, using desktop Chromium and Pixel-7-emulated Chromium |
| Current-source credential-marker/literal scan | **485 source/config files checked; no findings for the tested patterns** | A limited current-tree check, not a complete secret scanner or a history scrub |
| `git diff --check` | **Pass** | No introduced whitespace errors |
| Graceful local supervisor stop/restart | **Observed export and restore** | Ctrl+C exports emulator state; the next run restores it and seeds only missing records |

**Do not add these counts into one “unique tests” number.** The emulator command also runs some offline rule checks, and the 12 browser executions are six scenarios repeated twice. The two skips in `npm test` are the explicitly gated live-emulator suites; they were run separately through `test:emulator`. Historical Jest/Redux/component test files are retained but were not counted as executed.

### Actual browser coverage

The final browser run used the **compiled production server**, not hot reload. Each scenario asserts no uncaught page errors, no unexpected failed browser requests, and no external HTTP(S) attempts in the observed flow. External origins are blocked by the test harness so a regression cannot contact the original operator's services.

1. Administrator signs in through Firebase Auth and sees actual local data on dashboard, boards, board detail, Teams, new forums, Evals and Users; Attendance states its unimplemented status. Retired session diagnostics return 404 without the old output.
2. Real UI form creates a task; the user posts a rich-text comment, edits the task title, reloads and sees persisted data, then deletes the task. Admin SDK reads independently confirm the task/comment records. Test-created data is scoped and cleaned up.
3. A stored malicious board-comment fixture has script/event-handler/JavaScript-link content removed before rendering. This checks the repaired board-comment renderer, not every inherited HTML path.
4. A member session survives reload, can read its seeded board, cannot enter Users administration, and receives 403 from the privileged email API.
5. Mobile-emulated login buttons are inside the viewport, the fictional-data label is visible, sign-in works and administration remains denied.
6. The mobile-emulated account menu is reachable, Logout works, the cookie no longer authenticates, and protected navigation returns to sign-in.

### Real emulator coverage

- Anonymous/auth-only/uninvited/unverified access denial.
- Profile/presence self-writes versus role escalation, invitation-parent replacement, wrong application ID and mixed multi-path writes.
- Active ADMIN invitation/configuration writes and RTDB denial after live role/access/enablement changes.
- Private-board direct/query reads, nested lists/tasks/comments, creator/member boundaries and immutable ownership.
- Linked team-task mirror access, admin provisioning, global configuration and unknown-path denial.
- Storage membership, MIME/extension/size restrictions, overwrite protection, ownership metadata and delete rules.
- Denial of client-forged scheduler leases/control fields and durable receipts.
- Actual Auth-emulator accounts, signed session cookies, 24-hour TTL, exact-origin checks, invalid/forged role payloads, session refresh, disabled invitations and logout.
- Disabled integrations return explicit errors; retired debug/token routes return constant retirement responses.
- Due/future RTDB jobs and current Firestore schedules use the real worker transport; replay does not duplicate the published RTDB record.

Mock emulator tokens are used for many **rules** cases; the separate runtime cases use real Auth-emulator sign-in and server-issued claims. Those are distinct trust-chain tests.

## Reviewed screenshots

All pictured identities and business records are fictional.

- [Desktop board](../artifacts/verification/local/board-desktop.png)
- [Desktop new forum](../artifacts/verification/local/forum-desktop.png)
- [Desktop dashboard](../artifacts/verification/local/home-desktop.png)
- [Mobile-emulated login](../artifacts/verification/local/login-mobile.png)
- [Mobile-emulated dashboard/header](../artifacts/verification/local/home-mobile.png)

The login, header, board and forum images were inspected visually. They are not proof of every interaction or a complete responsive-design/accessibility audit. Mermaid diagrams in the architecture guides are source-authored explanations; their rendered appearance was not visually verified.

## Failures found and corrected during verification

- **First-login transaction:** an indexed RTDB read did not populate the transaction's initial local cache. Returning `undefined` on that initial null aborted valid invitations. A safe no-op null proposal now permits the server CAS retry without recreating a deleted invitation.
- **Origin mismatch:** Next normalized the internal request origin differently from the external loopback URL. Exact configured `APP_ORIGIN` now governs CSRF checks; missing/foreign origins are still denied.
- **Worker transport:** the real SDK rejects `ref('')`; the adapter maps the worker's root sentinel to `ref('/')`, with regression coverage.
- **Storage overwrite:** create authorization needed an explicit `resource == null` condition to prevent replacing an existing ownerless object through an upload path.
- **Framework build:** upgraded animation typings needed native SVG dash animation; the root template could not call provider hooks on standalone error routes. Provider-dependent legacy modals moved inside ClientLayout and the global-error page is independent.
- **Conditional hooks:** dashboard/session-loading, permission gates, legacy modal wrappers and query callbacks violated hook ordering. These were repaired rather than disabling the lint rule.
- **Browser navigation:** forum breadcrumbs prefetched nonexistent `/forumshift`; copied board-path links needed a redirect to the implemented query-driven view.
- **Mobile behavior:** default Firebase Auth initialization eagerly loaded a Google popup/redirect script on mobile even for password-only emulator sign-in. Emulator mode now omits that resolver. The inherited header pushed the account menu offscreen; bounded scrolling navigation fixes that control's reachability.
- **Test harness:** strict selectors initially matched both sidebar/card or outer/inner task nodes. Selectors now target the intended card/dialog. The final full run passed twice. One task left by an interrupted early assertion was removed by its exact known fixture ID/title, not by clearing user data.
- **Development exploration:** initial hot-reload runs hit long compilation/chunk timeouts on the shared host. They were not reported as passing. Final browser acceptance ran against the production build.

## Dependency audit — unresolved findings remain

Audit snapshot from 1 December 2026. These counts are package-graph findings, not measured exploitable vulnerabilities in every application path; they can change as advisories are updated.

| Dependency graph | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| Original root lockfile, all dependencies | 8 | 38 | 58 | 2 | 106 |
| Repaired root lockfile, all dependencies | **0** | 9 | 45 | 1 | 55 |
| Repaired root, production dependencies only | **0** | 6 | 40 | 1 | 47 |
| Repaired Functions, production dependencies only | **0** | **0** | 8 | 0 | 8 |

The separate Functions graph initially retained five critical findings; compatible updates removed those before its tests were rerun. Root findings remain around the inherited Firebase/Tiptap/export/tooling dependency trees, including **XLSX with no npm-registry fix reported**. Do not apply the audit's suggested major downgrades/upgrades blindly. These findings require a planned migration/replacement and retesting before public production use.

Selected installed versions: Next **16.4.6**, React **18.3.1**, Firebase Web SDK **10.14.1**, Firebase Admin **12.7.0**, Firebase CLI **15.37.0**, Playwright **1.65.1**, html2pdf **0.14.0**, Nodemailer **10.6.2**, Sharp **0.35.6**. React 18 support is deprecated by Next 16; it was retained for inherited UI compatibility, not presented as a completed React 19 migration.

## Environment and CI

Local execution: **macOS arm64**, Node **24.14.1**, npm **11.11.0**, Java **25.0.3**, Chromium **159.0.8154.6** through Playwright. Java's deprecated-Unsafe notices and Firebase CLI warnings were visible; they did not represent a passing test being ignored after a runtime failure.

[GitHub Actions](../.github/workflows/verify.yml) reproduces installation, type/lint checks, offline tests, production build, emulators and browser acceptance on **Ubuntu / Node 22 / Java 21**. It uses fictional local configuration, read-only repository permissions and no live-provider secrets. The live workflow/PR result is separate from this local ledger; check the repository's Actions page for that execution.

## Explicitly not certified or fully verified

- Public hosting, real Google SSO configuration, live Firebase IAM/index/latency/quota behavior, or any original organisation service.
- Live Zoho, Metabase, SMTP delivery and YouTube metadata success paths; they remain disabled in the sandbox. Mock-provider tests do not establish live-account validity.
- Every team creation/transfer/allocation flow; both complete forum write/moderation/upload matrices; all drag/reorder/copy/archive paths; report/PDF/XLSX exports; analytics formula correctness; large datasets or sustained load.
- Safari/WebKit, Firefox, real phones, keyboard/screen-reader accessibility, or a complete mobile redesign. Mobile checks use Chromium emulation.
- Immediate cross-service role revocation, confidential forum audiences, private bearer-token downloads, all field invariants, rate limits, malware scanning, retention policy or production incident recovery.
- Atomic board/team mirrors and durable deletion cleanup. In particular, deleting a Firestore parent does not automatically delete its subcollections; inherited browser cleanup can leave orphaned comments/files. The tests clean their own fixtures separately and do not certify complete business-data erasure.
- A complete LMS or Attendance implementation. Attendance is a transparent placeholder; Training remains principally a handbook. No Redis layer or microservice deployment was invented.
- Secret-free Git history or unrestricted redistribution rights. The faithful fork retains upstream history, including exposed historical credentials, and the upstream had no license file. Original operators must rotate their own exposed secrets; no historical credential was used and no history was rewritten.

See [DATABASE-SECURITY](DATABASE-SECURITY.md), [SCHEDULING](SCHEDULING.md), [INTEGRATIONS](INTEGRATIONS.md) and [TRADEOFFS](TRADEOFFS.md) for the design consequences and next steps.
