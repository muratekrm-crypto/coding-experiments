# ADR 0004 — Authorization

## Context

Five org roles (owner, admin, member, guest, viewer) combine with relationships (team membership
and lead role, project membership, space membership, channel membership, creator/author,
visibility). Scattered `if (role === 'admin')` checks are the classic source of broken access control.

## Decision

- A single **pure** policy, `packages/shared/src/authz/policy.ts`:
  `can(subject, action, resource) → { allowed } | { allowed: false, reason }`. Resources are
  explicit context objects (`{ kind: 'issue', team: { visibility, teamRole, archived }, isCreator }`).
- API keys add a scope check on top of the role decision (`requiredScope(action, kind)`).
- The server never decides authorization ad hoc: it loads a _truthful_, tenant-scoped context through
  `apps/server/src/authz/resources.ts` loaders and calls `authorize(org, action, resource)`.
- Denials map to HTTP: `not_member`/`not_visible` → **404** (no existence leak), `invalid_target`/
  `archived` → 422, everything else → 403.
- The **authorization matrix** (`matrix.ts`) is data. It drives unit tests for the policy, HTTP-level
  matrix tests against real routes, and the generated documentation.
- The web client imports the same policy to hide controls the user cannot use (UX only).

## Consequences

- Policy changes are reviewable in one file and immediately covered by matrix tests.
- List endpoints must filter with the same rules (`readableTeamIds`, `readableProjectCondition`, …);
  these helpers live next to the loaders to keep the two in sync.
- The policy is a target for mutation testing (pure, high value).
