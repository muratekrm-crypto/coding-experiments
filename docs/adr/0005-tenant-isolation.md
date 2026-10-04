# ADR 0005 — Tenant isolation

## Options

1. Database per tenant — strongest isolation, heavy operational cost, poor fit for users in many orgs.
2. Schema per tenant — similar costs, migrations multiply.
3. **Shared schema with `organization_id` on every tenant row** — simple operations, cross-org users are natural; isolation depends on discipline.
4. Option 3 plus PostgreSQL Row-Level Security.

## Decision

Option 3 with defense in depth:

- Every tenant table has `organization_id NOT NULL REFERENCES organizations ON DELETE CASCADE`.
- Org-scoped REST paths (`/api/v1/orgs/:orgId/…`): the route layer resolves membership first; non-members get 404.
- Every lookup — including by primary key — filters by `organization_id = :orgId` (loaders in `authz/resources.ts`). An id from another tenant is indistinguishable from a missing id.
- Ids inside request bodies (assignee, labels, project, team…) are verified against the same org.
- WebSocket rooms derive the org from the resource row, never from the client.
- API keys are bound to one organization.
- Cross-tenant tests exist for every module (bug-hunt round 2 sweeps every id-taking route).

RLS (option 4) is deferred: it would require every query to run inside a transaction that sets
`app.current_org`, complicating pooling and background jobs. The app-level scoping above is enforced
centrally and heavily tested; RLS remains a documented hardening step (see docs/security-threat-model.md).

## Consequences

- Organization deletion is a soft delete (immediately invisible) followed by a hard delete that cascades through all tenant tables after 30 days.
