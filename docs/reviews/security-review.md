# Security review — NEXUS (server, shared, web)

Date: 2026-10-04 · Base: `claude/sharp-dijkstra-z1bt5r` @ c2c326e · Threat model validated:
[../security-threat-model.md](../security-threat-model.md)

## 1. Scope

- `apps/server`: authentication (`src/auth`), authorization (`src/authz`, policy use in every
  module), HTTP pipeline (`src/http`), libraries (`src/lib`: crypto, password, JWT, SSRF,
  redaction, rate limits), realtime gateway (`src/realtime`), GraphQL (`src/graphql`), and the
  modules `attachments`, `webhooks`, `integrations`, `api-keys`, `organizations`, plus spot
  checks of `issues`, `comments`, `views`, `dashboards`, `automations`, `databases`, `search`,
  `documents`, `chat`, `email`, `dev`.
- `packages/shared`: authorization policy + matrix, rich-text sanitizer, contracts (bodies are
  `.strict()`), realtime protocol.
- `apps/web`: `src/proxy.ts` (CSP), `next.config.ts` headers, `src/lib/api/client.ts`,
  redirect handling (`safeNext`), search-snippet rendering, external links, browser storage.
- Configuration: `config/env.ts`, `.env.example`, `docker-compose.yml`, `deploy/Caddyfile`.
- Dependencies: `pnpm audit` (all and `--prod`).

## 2. Method

- Manual code review of the areas above against the threat model's STRIDE tables.
- Local exercises with the integration harness (real PostgreSQL/Redis, `app.inject` and a
  listening server for WebSockets); every fixed finding has a regression test.
- Automated scanners (all in `apps/server/test/security/`):
  - `cross-tenant.test.ts` (existing): every org-scoped OpenAPI operation with another org's ids.
  - `role-escalation.test.ts` (existing, extended): viewer / guest write scan, **new**: an
    owner's read-only API key must not change anything (found SR-11).
  - `concealed.test.ts` (**new**): same-org scanner — a member, viewer and guest outside a
    private team / space / channel call every org operation with the concealed ids, a 403 is
    compared with an unknown id (existence oracle), and every list endpoint is searched for
    the marker (found SR-07; extended for SR-09).
  - `graphql-scanner.test.ts` (**new**, schema-driven via introspection): every id-bearing
    argument / input field of mutations, `Organization` fields and one nested list level is
    probed with ONE foreign id at a time next to an own-id baseline that must succeed (29/29
    single-object probes conclusive, 68 probes); every mutation against another org id; plus a
    generated deep walk of the whole graph by member / viewer / guest after cross-linking
    public objects to hidden ones (parents, children, relations, shared projects, milestones,
    team labels) — the hidden marker must never appear (found the GraphQL half of SR-09).
  - `realtime-scanner.test.ts` (**new**): every room kind of the protocol (a kind without a
    probe fails) with ids of another org and concealed ids of the own org, for every role;
    unknown-id answers must be identical; typing / presence / `doc.sync` / `doc.awareness`
    frames to those rooms are refused; and REST mutations on concealed content (issue,
    comment, message, DM, project, document, label, team) never deliver an event to
    low-privilege sockets subscribed to everything they may read.
  - `review-regressions.test.ts` (**new**): one targeted regression per fixed finding.
- ReDoS: every regex literal of server / shared / web was extracted with the TypeScript AST and
  checked with `safe-regex2`; candidates with overlapping adjacent quantifiers were timed on
  hostile inputs (found SR-05).
- `pnpm audit` and `pnpm audit --prod`.

## 3. Findings

Severity is CVSS-style (High ≥ 7, Medium 4–6.9, Low < 4, Info = hardening / no direct impact).
Commit for all fixes: 65b34ce (`fix(security): close review findings SR-01..SR-11 …`).

| ID    | Sev.   | Area             | Description                                                                                                                                                                                                                                                       | Exploit scenario                                                                                                                                                                                           | Decision + rationale                                                                                                                                                                                                                                          | Test                                                                                        |
| ----- | ------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| SR-01 | Medium | AuthN / redirect | Open redirect: `safeRedirectPath` (OAuth `redirectTo`) and web `safeNext` validated the raw value, but returned the URL-normalized path; `/..//evil.example` normalizes to `//evil.example`, which `new URL(path, APP_URL)` / the router resolve to another host. | Phishing link `…/oauth/github/start?redirectTo=/..//evil.example` (or `/login?next=/..//evil.example`) lands the freshly signed-in victim on an attacker page that mimics NEXUS.                           | **Fixed**: the normalized result is re-checked (`//`, `/\`), and the OAuth callback additionally refuses any target whose origin is not `APP_URL`'s.                                                                                                          | `review-regressions` SR-01 (unit + full OAuth flow); web `lib/__tests__/navigation.test.ts` |
| SR-02 | Medium | AuthN / OAuth    | Pre-account takeover: OAuth linked a provider-verified email to an existing **never-verified** local account, and magic-link sign-in did the same, keeping the registrant's password, sessions and API keys.                                                      | Attacker registers `victim@corp` with a password; the victim later signs in with Google / a magic link and uses the account (joins orgs via invitations); the attacker keeps logging in with the password. | **Fixed**: `claimUnverifiedAccount` — on the first proof of mailbox ownership by OAuth or magic link, the password is cleared, all sessions and API keys of the account are revoked, the email is marked verified, audited `auth.unverified_account_claimed`. | `review-regressions` SR-02 (OAuth, magic link, verified-account control)                    |
| SR-03 | Medium | Info disclosure  | Member directory `q` filter matched emails for guests / viewers although their emails are hidden from them (search already excluded them).                                                                                                                        | A guest probes `GET /members?q=a`, `q=al`, … and reconstructs every member's email address character by character.                                                                                         | **Fixed**: guests / viewers match names only.                                                                                                                                                                                                                 | `review-regressions` SR-03                                                                  |
| SR-04 | Medium | AuthZ            | `POST /invitations` accepted `teamIds` checked only for existence; acceptance inserts team memberships. With `allowMemberInvites`, a member could place an invitee in any team, including private ones (and probe private team ids: 404 vs 201).                  | A member invites a second address of their own with `teamIds: [privateTeam]`, accepts, and reads the private team's issues.                                                                                | **Fixed**: each team must pass `authorize(org, 'administer', team)` (same rule as `POST /teams/:id/members`): concealed → 404, not manageable → 403.                                                                                                          | `review-regressions` SR-04                                                                  |
| SR-05 | Medium | DoS (ReDoS)      | `parseStrictNumber` used `/\d+\.?\d*/`, quadratic on long digit runs (10 000 digits + `x` ≈ 185 ms). Converting a database property to `number` parses every cell on the API event loop.                                                                          | A member who can edit a database fills a few thousand cells with 10 000-digit strings and changes the property type: minutes of blocked event loop for every tenant on that API process.                   | **Fixed**: unambiguous regex `/\d+(?:\.\d*)?/` (same language, property-tested against the old one).                                                                                                                                                          | `databases/values.test.ts` (timing + equivalence property)                                  |
| SR-06 | Low    | AuthN            | `POST /transfer-ownership` verifies the owner's password without any rate limit (only the global 1200/min).                                                                                                                                                       | With a stolen session (no password), an attacker uses the endpoint as a password-guessing oracle.                                                                                                          | **Fixed**: `RATE_LIMITS.passwordConfirmUser` (10 / 15 min per principal) on the route.                                                                                                                                                                        | `review-regressions` SR-06                                                                  |
| SR-07 | Low    | AuthZ / oracle   | Saved views: `PATCH`/`DELETE` authorized ownership (403) before checking the view's team/project scope (404), so shared views of concealed teams were distinguishable from unknown ids.                                                                           | Existence probing of view ids in private teams.                                                                                                                                                            | **Fixed**: scope check first.                                                                                                                                                                                                                                 | `concealed.test.ts`, `review-regressions` SR-07                                             |
| SR-08 | Low    | AuthZ            | Automation rule references (`move_to_project`, `projectId` conditions) were checked for existence only; rules run with a system (owner) context.                                                                                                                  | A team lead (member role) moves their team's issues into a project of a private team they cannot read (REST would refuse) and probes which project ids exist.                                              | **Fixed**: referenced projects must be readable by the rule's author; unreadable ones are reported exactly like unknown ones.                                                                                                                                 | `review-regressions` SR-08                                                                  |
| SR-09 | Low    | Info disclosure  | REST issue DTOs embedded the project and milestone (name, icon, color) of an issue even when the reader cannot read that project; GraphQL `Issue.milestone` did the same (GraphQL `Issue.project` was already null).                                              | An admin links a public-team issue to a project of a private team; every reader of the issue learns the hidden project's and milestone's names.                                                            | **Fixed**: `toIssueSummaries` filters with `readableProjectConditionFor` (Viewer now carries the role); `Issue.milestone` requires a readable project.                                                                                                        | `review-regressions` SR-09, `concealed.test.ts`, `graphql-scanner.test.ts` walk             |
| SR-10 | Low    | Config           | Dev email-preview routes (unauthenticated; expose every reset / magic-link / invitation token) defaulted to **on** whenever `NODE_ENV≠production`, and `NODE_ENV` defaults to `development` (docs said "404 unless `DEV_ROUTES=true`").                           | A deployment that forgets `NODE_ENV=production` lets anyone read `/api/v1/dev/emails?to=victim` and take over accounts.                                                                                    | **Fixed**: opt-in outside tests (`DEV_ROUTES ?? NODE_ENV === 'test'`); `.env.example` sets `DEV_ROUTES=true` for local development; CI / Playwright already set it.                                                                                           | `config/env.test.ts`                                                                        |
| SR-11 | Low    | API keys         | Self-service writes (leave team / space / channel, watch, favorites, `channels/read-all`) authorize with `read`, so a key with only the `read` scope could perform them.                                                                                          | A leaked read-only key is used to make its creator leave teams and channels (loss of access, integrity of memberships).                                                                                    | **Fixed**: central backstop in `registerRoute` — an API key needs at least one write scope for any non-GET request.                                                                                                                                           | `role-escalation.test.ts` (read-only key scan), `review-regressions` SR-11                  |
| SR-12 | Low    | AuthN            | Registration answers 409 for an existing email (account enumeration); the architecture doc claimed registration never reveals existence.                                                                                                                          | Enumerating which addresses have accounts (10 registrations / hour / IP).                                                                                                                                  | **Accepted**: a non-revealing registration needs an email-first UX change; rate limited; documented in the threat model.                                                                                                                                      | —                                                                                           |
| SR-13 | Info   | CSRF             | Double-submit CSRF token is a plain `nx_csrf` cookie (not `__Host-`, not bound to the session).                                                                                                                                                                   | Only exploitable by an attacker controlling a sibling subdomain (cookie tossing) when `COOKIE_DOMAIN` is shared.                                                                                           | **Accepted** (single public origin per ADR 0013); hardening candidate: `__Host-` prefix or HMAC binding to the session.                                                                                                                                       | —                                                                                           |
| SR-14 | Info   | Web ReDoS        | `apps/web/src/components/databases/model.ts` uses the same quadratic number regex as SR-05, but only on text the user is typing.                                                                                                                                  | Self-inflicted only.                                                                                                                                                                                       | **Accepted** (no cross-user impact); align with SR-05 when the file is next touched.                                                                                                                                                                          | —                                                                                           |
| SR-15 | Info   | Rate limits      | `RATE_LIMITS.refreshSession` is defined but unused (refresh is covered by the anonymous per-IP budget; refresh tokens are 256-bit).                                                                                                                               | None practical.                                                                                                                                                                                            | **Accepted**.                                                                                                                                                                                                                                                 | —                                                                                           |

Counts: High 0 · Medium 5 (all fixed) · Low 7 (6 fixed, 1 accepted) · Info 3 (accepted).

### Verified without findings (selection)

- Passwords: argon2id m=19 MiB t=2 p=1, rehash on login, dummy hash for unknown accounts, login
  rate limits per IP and per (lower-cased) account; tokens single-use, hashed, consumed with
  conditional `UPDATE … RETURNING`; refresh rotation with 30 s grace and reuse revocation;
  revocation on logout / logout-all / password reset; JWT HS256 pinned with iss/aud.
- Cookies: `nx_at` / `nx_rt` httpOnly, SameSite=Lax, `nx_rt` path-scoped, Secure from `APP_URL`
  (or `COOKIE_SECURE`); CSRF enforced in the shared pre-handler for every cookie-authenticated
  unsafe request (REST and GraphQL; GraphQL is POST + JSON only), refresh/logout check CSRF.
- OAuth: PKCE S256, Redis state consumed with GETDEL, browser-binding cookie, linking only on a
  provider-verified email (now plus SR-02).
- WebSocket: single-use 30 s tickets (GETDEL), session re-checked, Origin allow-list, room
  authorization via the shared loaders/policy, revocation via control channel + periodic
  re-validation (scanner: no gaps).
- Tenancy/AuthZ: no cross-tenant or concealed-resource access through REST path ids, GraphQL
  arguments or WebSocket rooms (scanners above); body ids validated per module (spot-checked
  issues, views, dashboards, comments, attachments `linkAttachments`).
- Uploads: magic-byte sniffing against an allow-list, blocked active types, served with
  `Content-Disposition` (RFC 6266), `nosniff`, `CSP: default-src 'none'; sandbox`, inline only for
  images/PDF; server-generated storage keys; filename sanitizing.
- SSRF: scheme/credentials/port/literal checks, WHATWG normalization of decimal/octal/hex IPv4,
  IPv4-mapped IPv6, connect-time DNS check (rebinding), no redirects, 10 s timeouts, bounded
  response excerpts; private targets refused in production by config validation.
- Secrets: webhook / integration secrets AES-256-GCM with the row id as AAD, shown once; API
  keys / tokens stored as SHA-256; pino path redaction + token pattern scrubbing; production
  rejects placeholder / low-entropy `JWT_SECRET` / `ENCRYPTION_KEY`; repository secrets are the
  documented placeholders only (`.env.example`, CI, test config).
- Input/output: rich text allow-list sanitizer (`safeUrl`, attrs copied by spec), no
  `dangerouslySetInnerHTML` except the nonce'd theme bootstrap; search snippets parsed (only
  `<mark>`); external links `rel="noopener noreferrer"`; emails HTML-escape every value; SQL is
  parameterized (`sql.raw` only with fixed operator tokens); JSON parser drops `__proto__` /
  `constructor`.
- Web headers: nonce CSP with `strict-dynamic`, `object-src 'none'`, `frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `nosniff`; no tokens in
  local/session storage (only UI preferences and chat drafts).

## 4. Dependency audit (`pnpm audit`, 2026-10-04)

`pnpm audit --prod`: **no known vulnerabilities**. `pnpm audit` (dev): 7 findings, all in
development-only tooling:

| Package (version) | Path                                                         | Advisory                 | Severity | Decision                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------ | ------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| braces 3.0.3      | `@next/eslint-plugin-next > fast-glob > micromatch > braces` | GHSA-vfj7-8cjw-p6xm      | High     | **Accepted**: no patched version exists; only evaluates glob patterns from the repository's own lint configuration at lint time.                                                                  |
| esbuild 0.18.20   | `drizzle-kit > @esbuild-kit/esm-loader > core-utils`         | GHSA-67mh-4wv8-2f99      | Moderate | **Accepted**: the advisory concerns esbuild's _serve_ mode (any website can read the dev server's responses); drizzle-kit only uses the transform API in a CLI run. `core-utils` pins `~0.18.20`. |
| esbuild 0.27.7    | `tsup > esbuild`                                             | GHSA-g7r4-m6w7-qqqr      | Low      | **Accepted**: Windows dev-server file read; tsup only builds (no serve), CI/build run on Linux. tsup requires `^0.27`.                                                                            |
| qs 6.15.1         | `@stryker-mutator/core > typed-rest-client > qs`             | GHSA-q8mj…, x5fp…, 4mjr… | Moderate | **Accepted**: mutation-testing reporter client, never exposed to untrusted input.                                                                                                                 |
| uuid 8.3.2        | `autocannon > hyperid > uuid`                                | GHSA-w5hq-g745-h8pq      | Moderate | **Accepted**: load-testing tool; hyperid uses `crypto.randomUUID` on Node ≥ 15 and never passes a buffer.                                                                                         |

Overrides were evaluated but not applied in this pass: `@esbuild-kit/core-utils` and `tsup`
pin esbuild minors outside the patched ranges (an override would be an unsupported combination
needing proof that `drizzle-kit generate` and the tsup build still work), and the remaining
packages are not reachable from production code. Re-run `pnpm audit` in CI (already in place)
and revisit when drizzle-kit drops `@esbuild-kit` and tsup moves to esbuild ≥ 0.28.1.

## 5. Residual risks

- Shared-schema tenancy without PostgreSQL RLS (ADR 0005): a future query that omits the org
  filter would cross tenants; mitigated by loaders and the four scanners, which now also cover
  GraphQL and WebSocket.
- Inbound email trusts the `From` header for the sender identity (no SPF/DKIM/DMARC check);
  anyone who learns an inbound address can create issues as a member allowed to post in the
  configured team. Ingress itself is protected by the per-integration bearer token.
- No per-organization storage quota: uploads are size- and rate-limited per user (60 × 25 MB /
  10 min) and pending files are purged after 24 h, but linked files accumulate.
- Email verification by link (`/verify-email`) does not apply the SR-02 eviction: a victim who
  clicks the verification link of an account an attacker pre-registered verifies the attacker's
  account. Requires the victim to act on an unexpected email.
- Account enumeration through registration (SR-12) and the CSRF cookie design (SR-13).
- ~~An issue moved from a public team to a private one is published (new snapshot) to the old
  team room once.~~ Closed after the review: the team an issue leaves receives only its id
  (`test/realtime/revocation-moves.test.ts`).
- ~~API keys with `admin` scope can mint further keys; revoking the first key does not revoke
  keys it created.~~ Closed after the review: key creation now refuses API keys
  (`allowApiKey: false`), so a leaked key cannot leave credentials behind
  (`test/api-keys/api-keys.test.ts`).
- Dependency findings in §4 (development tooling only).

## 6. Not reviewed

- `apps/web` feature pages beyond the files listed in §1 (other engineers were changing them in
  parallel), the Tiptap/Yjs client internals, and Next.js server components other than the
  root layout.
- Yjs CRDT update semantics in depth (`documents/collab.ts`, `realtime/doc-sync.ts`) beyond the
  read-only-peer and subscription checks.
- Notification digest / email delivery workers, recurrence, retention and purge jobs
  (`jobs/`, `notifications/maintenance.ts`) beyond redaction of failed payloads.
- Database query engine (`databases/query*.ts`) beyond the SQL-construction review.
- Infrastructure outside the repository (TLS termination, Redis/PostgreSQL hardening, backups,
  object storage driver which does not exist yet).
- Mutation testing of the policy and a live run against production-like `docker compose`.

## 7. Validation (this branch, after merging `claude/sharp-dijkstra-z1bt5r` @ e70ebd9)

- `pnpm --filter @nexus/server|@nexus/shared|@nexus/web typecheck`: clean.
- ESLint (`--max-warnings=0`) and Prettier on every touched file: clean.
- `cd packages/shared && npx vitest run`: 7 files, 1032 tests passed.
- `cd apps/server && npx vitest run` (unit + integration): 1461 tests, 1460 passed; the one
  failure was `test/graphql/schema.test.ts` because the committed SDL lacked the new
  `Issue.milestone` description — regenerated with `graphql:schema`, then that file plus the
  whole `test/security` folder re-run: 7 files, 48 tests passed.
- `cd apps/web && npx vitest run`: 838 tests, 837 passed; the failure was a 5 s timeout of
  `issue-detail/__tests__/issue-page.test.tsx` while the server suite ran in parallel — it
  passes when re-run (unrelated to this review).
- Regression tests were confirmed to fail before the fix for SR-01 (Node repro of the
  normalization), SR-05 (old regex timed at ~185 ms per 10 000-digit cell vs. the 50 ms
  budget), SR-07 (the concealed scanner reported `DELETE /views/{viewId} → 403 reveals the
resource exists`) and SR-11 (the read-only key scan listed 11 successful writes). For the
  other findings the failing pre-fix behaviour follows from the code paths quoted in §3;
  re-running `test/security/review-regressions.test.ts` on c2c326e is a cheap independent
  confirmation (not done here: temporarily reverting the fixes in this worktree was refused by
  the session's permission policy).
