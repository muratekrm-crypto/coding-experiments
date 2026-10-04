# ADR 0003 — Authentication

## Context

Requirements: password login with remember-me, email verification, password reset, magic links,
OAuth, device/session management (log out one device or all), immediate revocation, refresh-token
rotation with reuse detection, API access for scripts and integrations, and WebSocket auth.

## Decision

- **Sessions** are database rows (one per device). Every access token carries its session id and the
  API checks the session on each request (a primary-key lookup), so revocation is immediate.
- **Access tokens**: HS256 JWT, 15 minutes, issuer/audience pinned, algorithm allow-listed.
- **Refresh tokens**: opaque 256-bit random values, stored as SHA-256 hashes, rotated on every use.
  A used token presented again after a 30-second grace window revokes the whole session (theft
  detection); inside the window a concurrent refresh from another tab gets a sibling token. Row
  locks serialize concurrent rotations.
- **Browsers** receive tokens only as cookies: `nx_at` (httpOnly, Lax), `nx_rt` (httpOnly, scoped to
  `/api/v1/auth`, persistent only with remember-me) and `nx_csrf` (double-submit token required on
  unsafe cookie-authenticated requests). Non-browser clients opt into `tokenTransport: "body"`.
- **Passwords**: argon2id (19 MiB, t=2), rehash on login when parameters increase, common-password
  and email-substring checks; equal-time verification for unknown accounts.
- **Email tokens** (verification, reset, magic link, email change): single use, purpose-bound,
  hashed, consumed with a conditional `UPDATE … RETURNING` so concurrent use cannot double-spend.
  Requests for reset/magic links never reveal whether an account exists.
- **OAuth**: provider interface (GitHub, Google, local "dev" provider), authorization code + PKCE,
  state stored server-side and bound to the browser with a cookie, accounts linked only on a
  provider-verified email, post-login redirects restricted to relative paths.
- **API keys**: org-bound `nxk_<prefix>_<secret>`, hash stored, shown once, scoped, expiring,
  revocable; a key acts as its creator and dies when the creator leaves the org.
- **WebSockets**: single-use 30-second tickets issued over HTTPS (no long-lived credential in URLs).
- MFA-ready: the user record carries `mfa_enabled` and an encrypted secret slot; enrollment is future work.

## Consequences

- One indexed query per request for session validation (acceptable; measured in the performance review).
- Password reset and password change revoke other sessions; refresh reuse revokes the session and is audited.
