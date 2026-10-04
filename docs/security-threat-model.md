# Security threat model

Scope: the NEXUS web app, API (REST, GraphQL, WebSocket), worker, PostgreSQL, Redis, file storage
and outbound integrations. Method: assets → trust boundaries → STRIDE per boundary → mitigations
(with the code that implements them) → residual risks. Reviewed with every release that changes
authentication, authorization, tenancy, file handling or outbound requests; findings of each
review pass are recorded in [reviews/](reviews/).

## 1. Assets

| Asset                                                                    | Impact if compromised                                           |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Tenant content (issues, documents, messages, files, databases)           | Confidentiality breach across customers; the top-priority asset |
| Credentials: passwords, sessions, refresh tokens, API keys, OAuth        | Account takeover, persistent access                             |
| Tenant boundaries (which user belongs to which org, with what role)      | Cross-tenant access, privilege escalation                       |
| Integrity of history (activity, audit log, versions)                     | Loss of accountability, forensic blind spots                    |
| Secrets held for customers (webhook signing secrets, integration tokens) | Forged deliveries to customers, access to their systems         |
| Availability of API, realtime and workers                                | Outage for all tenants (shared infrastructure)                  |

## 1a. Actors

| Actor                                         | Capabilities assumed                                                      | Main goals                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Anonymous internet user                       | Any HTTP/WebSocket request, any volume, spoofed headers                   | Account takeover, enumeration, denial of service                    |
| Registered user without the organization      | A valid session; can create their own organizations; knows or guesses ids | Cross-tenant reads/writes (BOLA), probing private names             |
| Member by role (guest, viewer, member)        | A valid membership; the UI hides what the API may still accept            | Escalation beyond their role, reading private teams/spaces/channels |
| Organization admin / owner                    | Full control of one organization                                          | Reaching other tenants, the platform, or other members' credentials |
| Former member / revoked session               | Old tokens, cookies, API keys, open WebSockets, notification links        | Keep access after removal                                           |
| API key holder (script, integration)          | A key with scopes; possibly leaked                                        | Act beyond its scopes, outlive revocation, mint new credentials     |
| Inbound sender (GitHub, email ingress)        | Can send arbitrary payloads to the public ingress URLs                    | Forged events, writes into a tenant                                 |
| Webhook receiver (customer-controlled)        | Controls the endpoint URL, its DNS and its responses                      | SSRF into the private network, replaying deliveries elsewhere       |
| Operator / insider with infrastructure access | Database, Redis, logs, backups                                            | Reading secrets (mitigated by hashing/encryption and log redaction) |

## 1b. Entry points

| Entry point                                                             | Authentication                                        | Notes                                                                                                   |
| ----------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| REST `/api/v1/**` (199 operations)                                      | Session cookie + CSRF header, bearer token or API key | Strict zod bodies; org routes resolve membership on every request                                       |
| GraphQL `/graphql`                                                      | Same principals as REST                               | Depth / cost / alias limits; same services and policy as REST                                           |
| WebSocket `/ws`                                                         | Single-use 30 s ticket                                | Room subscriptions authorized per room and re-validated on changes                                      |
| Email links (reset, magic link, verification, email change, invitation) | Possession of a single-use hashed token               | Rate limited per IP and per address                                                                     |
| OAuth callback                                                          | PKCE + server-side state                              | Same-origin redirect targets only                                                                       |
| Inbound integrations (GitHub webhooks, email ingress)                   | HMAC signature / per-integration bearer token         | Deleted organizations and disabled integrations are refused                                             |
| File upload / download                                                  | Session or API key                                    | Content sniffing, inline only for images/PDF, sandbox CSP on downloads                                  |
| Worker → customer webhook URLs, Slack                                   | — (outbound)                                          | SSRF guard at configuration and at connect time; no redirects                                           |
| Health `/health`, `/ready`; metrics `/metrics`                          | None / bearer token in production                     | No tenant data                                                                                          |
| Development routes `/api/v1/dev/*`                                      | None                                                  | Opt-in outside tests (`DEV_ROUTES=true`), always off in production                                      |
| Web app (Next.js)                                                       | Cookies (same-site)                                   | Nonce CSP with `strict-dynamic`, `frame-ancestors 'none'`; no `dangerouslySetInnerHTML` of user content |

## 2. Trust boundaries

```mermaid
flowchart LR
  B[Browser<br/>untrusted] -- TLS, cookies, CSRF header --> P[Reverse proxy]
  K[API client with key<br/>untrusted] -- TLS, Bearer key --> P
  G[GitHub / email ingress<br/>untrusted] -- signed requests --> P
  P --> A[API]
  A <--> D[(PostgreSQL)]
  A <--> R[(Redis)]
  W[Worker] <--> D
  W <--> R
  W -- SSRF-guarded HTTPS --> X[Customer webhook URLs<br/>untrusted network]
  A --> S[(File storage)]
```

1. Browser ↔ proxy/API (all input untrusted, including headers, cookies and WebSocket frames).
2. API key clients and inbound integrations (authenticated but untrusted content).
3. Tenant ↔ tenant inside shared tables (the most important logical boundary).
4. Application ↔ data stores (trusted network; credentials from the environment).
5. Worker → arbitrary customer URLs (outbound requests to untrusted destinations).

## 3. Threats and mitigations (STRIDE)

### Spoofing

| Threat                                                              | Mitigation                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password guessing / credential stuffing                             | argon2id hashing (`lib/password.ts`); rate limits per IP and per account (`RATE_LIMITS.loginIp`, `loginAccount`); identical error and similar timing for unknown accounts; re-authentication checks are throttled too (`passwordChangeUser`, `passwordConfirmUser` for ownership transfer). |
| Stolen access token                                                 | 15-minute lifetime; session id claim re-checked on every request so revocation is immediate (`auth/authenticate.ts`).                                                                                                                                                                       |
| Stolen refresh token                                                | Rotation on each use, hash-only storage, reuse detection (older token after the 30 s grace) revokes the session and is audited (`auth/sessions.ts`).                                                                                                                                        |
| Login CSRF / OAuth account confusion                                | PKCE, server-side state in Redis, browser-binding cookie, same-origin redirect paths only — checked after URL normalization, plus an origin pin on the callback (`auth/oauth.ts`, `safeRedirectPath`; web `safeNext`).                                                                      |
| Pre-account takeover (attacker pre-registers the victim's address)  | The first proof of mailbox ownership through OAuth or a magic link on a never-verified account clears its password and revokes its sessions and API keys (`claimUnverifiedAccount`, audited `auth.unverified_account_claimed`).                                                             |
| Forged inbound webhooks (GitHub, email)                             | HMAC `X-Hub-Signature-256` verified over the raw body with constant-time compare; per-integration bearer token for email ingress; delivery-id dedupe; per-integration rate limit.                                                                                                           |
| Forged WebSocket identity                                           | Connections require a single-use, 30-second ticket from an authenticated HTTPS call; cookies are not used on the socket; Origin checked.                                                                                                                                                    |
| Email-link takeover (reset, magic link, verification, email change) | Single-use, short-lived, hashed tokens consumed atomically; email change requires confirmation from the new address and notifies the old one.                                                                                                                                               |

### Tampering

| Threat                                   | Mitigation                                                                                                                                                                                                                                          |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mass assignment / unexpected fields      | All bodies are strict zod schemas from `packages/shared/src/contracts`; unknown keys are rejected.                                                                                                                                                  |
| Prototype pollution                      | Custom JSON parser drops `__proto__`/`constructor` keys (`app.ts`); rich-text sanitizer copies only allow-listed attributes.                                                                                                                        |
| Cross-site request forgery               | Double-submit CSRF token (`nx_csrf` cookie + `x-csrf-token` header) on every cookie-authenticated state change; `SameSite=Lax` cookies; JSON-only bodies.                                                                                           |
| Stored XSS via rich text, comments, chat | Rich text stored as validated ProseMirror JSON, never HTML; rendered through React elements; links restricted to http(s)/mailto/relative (`safeUrl`); nonce-based CSP with `strict-dynamic` and `frame-ancestors 'none'` (`apps/web/src/proxy.ts`). |
| XSS via uploaded files                   | Content sniffing must match the declared type; only images and PDF may be inline; downloads send `Content-Disposition`, `nosniff`, and `Content-Security-Policy: default-src 'none'; sandbox`. SVG/HTML are never served inline.                    |
| XSS via search highlighting              | The server HTML-escapes text before adding `<mark>`; the client renders snippets with a parser that only accepts `<mark>` (no `innerHTML`).                                                                                                         |
| SQL injection                            | Parameterized queries only (Drizzle `sql` template tags bind values); the database query engine builds filters from validated property ids and binds every value.                                                                                   |
| Lost updates / race conditions           | Row locks, conditional updates, advisory locks for tree/ordering operations, optimistic `version` checks (409), unique constraints for idempotency; concurrency tests for each.                                                                     |
| Tampering with history                   | `activities`, `audit_logs`, `document_versions`, webhook attempts are append-only at the database level (trigger), not only in application code.                                                                                                    |

### Repudiation

- Security-relevant actions are audited (`events/audit.ts`): sign-ins and failures, session
  revocations, refresh-token reuse, password/email changes, role changes, member removal, ownership
  transfer, org deletion, API key creation/revocation, webhook and integration changes, admin
  deletion of others' content. Entries include actor, IP and user agent, request id, and are
  immutable. Audit metadata is redacted again on read.

### Information disclosure

| Threat                                              | Mitigation                                                                                                                                                                                                                    |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-tenant reads (IDOR)                           | Org-scoped routes, membership check per request, tenant-scoped loaders filter by `organization_id`; ids from bodies verified to belong to the org; cross-tenant ids → 404. Tested per module and in the authorization matrix. |
| Existence leaks (private teams/spaces/channels)     | Denials for non-members are 404, not 403; realtime events are published only to rooms whose readers may see them; search filters by readability in SQL before ranking.                                                        |
| Over-broad realtime subscriptions after role change | Control channel re-validates subscriptions on membership/role/session changes and periodically; revoked sessions are disconnected.                                                                                            |
| Secrets in logs                                     | pino path redaction + pattern scrubbing for tokens/keys/passwords (`lib/redact.ts`), URL query scrubbing, job-failure payload redaction; tests assert secrets never appear.                                                   |
| Secrets at rest                                     | Tokens and API keys stored as SHA-256 hashes; webhook/integration secrets encrypted with AES-256-GCM (`lib/crypto.ts`, `ENCRYPTION_KEY`) and shown to users only once.                                                        |
| Emails of members to low-privilege users            | Member emails are hidden from guests and viewers in APIs and search, and they cannot filter the directory by email either (no substring oracle).                                                                              |
| Names of objects in hidden containers               | References from readable objects to unreadable ones (an issue's project / milestone, parents, relations) are returned as null in REST and GraphQL.                                                                            |
| Error detail leaks                                  | Central error handler returns codes + messages, never stacks or constraint names; DB errors are mapped (`lib/db-errors.ts`).                                                                                                  |
| Metrics / operational data                          | `/metrics` requires a bearer token in production and is not routed by the proxy; `/ready` reports only dependency up/down and pool counts.                                                                                    |

### Denial of service

| Threat                     | Mitigation                                                                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request floods             | Per-principal and per-IP rate limits (`RATE_LIMITS` in `lib/rate-limit.ts`, Redis-backed so they hold across replicas); `429` with `Retry-After`.                           |
| Oversized payloads         | Body limit 1 MB (uploads 25 MB), rich-text node/depth/length limits, list `limit` ≤ 100, bulk operations ≤ 100 items, WebSocket frame size and per-connection message rate. |
| Expensive queries          | Keyset pagination only; capped calendar ranges; search candidate caps; GraphQL depth/cost/alias limits and per-principal rate limit.                                        |
| ReDoS                      | Regexes over user input are linear (no nested or overlapping adjacent quantifiers); reviewed with an AST-extracted `safe-regex` scan plus timing of candidates.             |
| Automation / webhook loops | Automation recursion depth limit and self-trigger suppression; per-automation run budget; webhooks auto-disable after repeated failures; retries with capped backoff.       |
| Slow outbound endpoints    | 10 s timeout, no redirects, bounded concurrency per worker queue.                                                                                                           |

### Elevation of privilege

| Threat                                          | Mitigation                                                                                                                                                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Role escalation (member → admin, admin → owner) | Single policy (`can()`), role-change rules (cannot grant above own role, single owner enforced by a unique index, ownership transfer only by the owner).                                                                                    |
| Guest/viewer acting beyond scope                | Guests see only teams/projects/spaces/channels they belong to; viewers are read-only; the generated matrix and per-module tests cover every action.                                                                                         |
| API key scope bypass                            | Keys bound to one org; scopes checked per route (`allowApiKey`, scope requirements) and a read-only key cannot make any non-GET request (backstop in `registerRoute`); keys revoked when their creator leaves the org.                      |
| Privilege by proxy (invitations, automations)   | Invitation `teamIds` require `administer` on each team; automation rules may only reference projects their author can read (rules run with a system context).                                                                               |
| SSRF via webhooks/integrations                  | URL validation at configuration (scheme, credentials, ports, private literals) plus connect-time DNS resolution check against private/link-local/loopback ranges (`lib/ssrf.ts`), which also defeats DNS rebinding; redirects not followed. |
| Path traversal in storage                       | Storage keys are server-generated random ids; user file names are only used in `Content-Disposition` (RFC 6266 encoded).                                                                                                                    |

### Named attack classes

Every class from the product brief, with where it is handled. Classes already covered by the STRIDE
tables above are summarized; the rest are analysed here.

| Class                                                              | Analysis and mitigation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Evidence                                                                                                                                                                                |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Broken object-level authorization (BOLA)                           | Every id is resolved through tenant-scoped loaders and `authorize()`; ids in bodies are verified to belong to the organization; concealed denials are 404. The same policy object backs REST, GraphQL and WebSocket rooms.                                                                                                                                                                                                                                                                                                                                              | `test/security/cross-tenant.test.ts`, `concealed.test.ts`, `graphql-scanner.test.ts`, `realtime-scanner.test.ts`                                                                        |
| Reflected XSS                                                      | The API only answers JSON (`nosniff`, CSP `default-src 'none'`); request values are never echoed into HTML. The web app renders through React (escaped) under a nonce CSP; search terms and snippets go through the `<mark>`-only renderer.                                                                                                                                                                                                                                                                                                                             | `test/http/headers.test.ts`; web search snippet tests                                                                                                                                   |
| Command injection                                                  | The server never spawns processes or shells (no `child_process` in `apps/server/src`); file names, URLs and user text only reach parameterized SQL, the storage driver (random keys) or HTTP clients.                                                                                                                                                                                                                                                                                                                                                                   | Static: `rg child_process apps/server/src` is empty                                                                                                                                     |
| Open redirects                                                     | Redirect targets after sign-in and OAuth must be same-origin paths, checked after URL normalization (SR-01 fixed `/..//evil.example`); the OAuth callback also pins the app origin.                                                                                                                                                                                                                                                                                                                                                                                     | `test/security/review-regressions.test.ts` (SR-01), web `navigation.test.ts`                                                                                                            |
| MFA-ready architecture weaknesses                                  | MFA is not implemented. The architecture keeps it addable without weakening today's flows: the user record reserves `mfa_enabled` and an encrypted secret slot; every sign-in path (password, OAuth, magic link) ends in one `createSession` call where a second factor would be required; sessions carry an id that a step-up could mark. Risks to watch when adding it: recovery codes must be hashed like passwords; magic links and OAuth must not bypass the second factor; the pre-account-takeover eviction (SR-02) must also clear an attacker's MFA enrolment. | ADR 0003; `auth/sessions.ts`                                                                                                                                                            |
| Session fixation                                                   | Not applicable by construction: there is no pre-authentication session. Each sign-in creates a new server-side session with random, hash-stored tokens and sets fresh cookies, so a value planted before sign-in is never adopted.                                                                                                                                                                                                                                                                                                                                      | `test/auth/auth.test.ts` (cookies, rotation)                                                                                                                                            |
| Session replay                                                     | Access tokens live 15 minutes and carry the session id, re-checked on every request; refresh tokens rotate on each use, and reuse of an older one (after a 30 s grace) revokes the whole session. Sign-out, "sign out other devices", password reset and member removal revoke sessions and close their sockets.                                                                                                                                                                                                                                                        | `test/auth/auth.test.ts` (refresh reuse); `test/realtime/auth.test.ts`; E2E `e2e/tests/80-sync.spec.ts`                                                                                 |
| Invitation abuse                                                   | Invitations need the `invite` permission (members only when the organization allows it, never above the inviter's role); `teamIds` need `administer` on each team (SR-04); per-organization rate limit and quota; tokens hashed, single-use, expiring; addresses normalized and duplicates refused; a deleted organization revokes its invitations.                                                                                                                                                                                                                     | `test/organizations/organizations.test.ts`, `test/http/quotas.test.ts`, `test/security/review-regressions.test.ts` (SR-04)                                                              |
| Object property injection / mass assignment                        | Strict zod bodies reject unknown keys (including `organizationId`, `__proto__`); the JSON parser drops prototype keys; JSON columns (custom field values, view configs, rule definitions) are validated by schema before storage.                                                                                                                                                                                                                                                                                                                                       | `test/http/conformance.test.ts`, `test/http/fuzz.test.ts`                                                                                                                               |
| Rate-limit bypass                                                  | Limits are kept in Redis (shared by all replicas) and keyed by the dimension that matters (IP, account, address, user, organization). Client IPs come from `X-Forwarded-For` only for the configured number of trusted proxy hops (`TRUST_PROXY_HOPS`, default 0), so a spoofed header cannot mint fresh IPs. Login is limited per IP **and** per account.                                                                                                                                                                                                              | 429 tests in `test/search`, `test/chat`, `test/attachments`, `test/realtime/auth.test.ts`, `test/graphql/security.test.ts`; auth-endpoint limits are being added (traceability AUTH-16) |
| Cache poisoning / deception                                        | Every API response defaults to `Cache-Control: no-store` (routes opt in explicitly, e.g. downloads `private` + ETag), so no shared cache stores per-user data; responses never depend on unkeyed headers such as `X-Forwarded-Host`; the web app's authenticated pages are rendered client-side from those API responses.                                                                                                                                                                                                                                               | `test/http/headers.test.ts`                                                                                                                                                             |
| Replay of outbound webhook deliveries                              | Each delivery is signed over `<timestamp>.<body>` and carries `Nexus-Event-Id`; receivers are told to reject timestamps older than five minutes and to deduplicate on the event id (documented with an executable verification snippet). Secrets can be rotated.                                                                                                                                                                                                                                                                                                        | `test/webhooks/delivery.test.ts`, `test/http/docs-examples.test.ts`                                                                                                                     |
| Stored XSS, CSRF, SSRF, SQL injection, IDOR, ReDoS, path traversal | See the STRIDE tables above.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | §5                                                                                                                                                                                      |
| Logging sensitive data                                             | Structured logs pass through path redaction and pattern scrubbing; tokens, keys, passwords and cookies are never logged; job-failure payloads are redacted.                                                                                                                                                                                                                                                                                                                                                                                                             | `test/api-keys/api-keys.test.ts`, `test/jobs/process.test.ts`, `test/audit/audit.test.ts`                                                                                               |

### Abuse cases

Misuse by legitimate accounts, beyond the attack classes:

| Abuse case                                               | Control                                                                                                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Spamming invitations or mentions to reach outsiders      | Invitation rate limit and quota; mentions only resolve to members of the organization; notification batching and per-user preferences.                                               |
| Scraping the organization (search, member directory)     | Per-user search rate limit; guests and viewers cannot see or match member emails (SR-03); keyset pagination with `limit` ≤ 100.                                                      |
| Flooding chat, comments or uploads                       | Per-user write rate limits, message size limits, upload size and rate limits, pending-upload cleanup.                                                                                |
| Automation or webhook loops amplifying load              | Recursion depth limit, self-trigger suppression, per-automation run budget; failing endpoints and automations are auto-disabled.                                                     |
| A departing admin leaving a way back in                  | API keys they created are revoked on removal; keys cannot mint keys; sessions and sockets are revoked; pending invitations they sent stay visible to the remaining admins (audited). |
| Deleting shared work in a read-only (archived) container | Only administrators may delete issues or pages there (bug hunt round 5).                                                                                                             |
| A deleted organization continuing to act                 | Consumers, deliveries and scheduled jobs skip deleted organizations during the grace period (bug hunt round 5).                                                                      |
| Widening visibility through a destructive action         | Unlinking a private project's only team is refused (it would make the project workspace-wide).                                                                                       |

## 4. Residual risks and follow-ups

- **Single-region shared database**: a SQL-level bug that omits the org filter would cross
  tenants. Defense in depth (PostgreSQL row-level security keyed by a per-transaction org setting)
  is a candidate future hardening; today it is covered by loaders, reviews and tests.
- **Local-disk storage** is for single-node deployments; multi-node needs the object-storage
  driver (ADR 0007).
- **Email ingress** relies on a bearer token rather than provider-specific signatures.
- **Recent documents** live in Redis and are best-effort.
- **Dependency risk**: `pnpm audit` runs in CI; see [reviews/security-review.md](reviews/security-review.md)
  for the latest results and accepted findings (all current findings are development tooling).
- **Email ingress sender identity** is the `From` header (no SPF/DKIM/DMARC verification).
- **Account enumeration** through registration (409 for an existing address), rate limited.
- **No per-organization storage quota** for attachments (per-user upload rate limits only).
- **Development routes** (`/api/v1/dev/*`, unauthenticated email previews) are opt-in outside
  tests (`DEV_ROUTES=true`) and always off in production.

## 5. Security testing

- Authorization matrix tests (roles × resources × actions, including non-members) and per-module
  cross-tenant tests.
- Automated scanners in `apps/server/test/security/`: REST cross-tenant and privilege
  escalation (incl. read-only API keys), same-org concealed resources (private team / space /
  channel), schema-driven GraphQL (foreign ids per argument + a deep walk for hidden content),
  and WebSocket rooms / frames / end-to-end event delivery.
- Property/fuzz tests for the rich-text sanitizer, URL validation, cursors, slug handling, search
  highlighting and JSON parsing.
- Integration tests for CSRF, refresh-token reuse, session revocation on the socket, SSRF blocks,
  upload content-type mismatches, webhook signature verification and replay protection.
- E2E tests with axe and with two concurrent users for realtime authorization.
