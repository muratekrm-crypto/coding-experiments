# API review

**Scope:** the public REST API (288 operations under `/api/v1`), the GraphQL endpoint, error and
pagination contracts, validation, limits, rate limiting and compatibility guarantees.
**Method:** static analysis of the generated OpenAPI document (status codes, envelopes, body
strictness, pagination parameters, naming), reading the route layer (`src/http/route.ts`,
`src/http/plugins/*`), and a new **conformance scanner** (`test/http/conformance.test.ts`) that
drives every org-scoped operation of the OpenAPI document with degenerate input as an owner of a
fully seeded organization.

## Findings

| ID    | Severity | Area          | Finding                                                                                                                                                                                                                                                                                                                                           | Decision / fix                                                                                                                                                                                                                                                                                 | Verification                                                                                                                                      |
| ----- | -------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| API-1 | High     | Validation    | `PATCH {}` returned **500** on organizations, labels and custom fields (Drizzle refuses an empty `SET`).                                                                                                                                                                                                                                          | Every partial-update body now requires at least one field (`hasSomeField` / `EMPTY_UPDATE_MESSAGE` in `contracts/common.ts`).                                                                                                                                                                  | Conformance scanner: every PATCH with `{}` → 400 `validation_error` with the error envelope (fails on the previous code).                         |
| API-2 | Medium   | Consistency   | The same input was a **silent 200 no-op write** on teams, workflow states, templates, projects and milestones (bumping `updatedAt`, recording activity), and 400 on 20 other endpoints.                                                                                                                                                           | Same fix (uniform 400). The team and workflow-state settings forms, which send diffs, skip the request when nothing changed; the workflow test that pinned the old 200 now asserts the 400.                                                                                                    | Web regression test `edits send only the changed fields…` (fails without the form change).                                                        |
| API-3 | Medium   | Resource caps | 22 list endpoints return their whole set (pickers, sidebars, settings), but teams, labels, spaces, custom fields, templates, milestones, pending invitations, memberships and sessions had **no upper bound** — an org (or a script with an API key) could make those responses arbitrarily large. Invitations listing silently truncated at 500. | `QUOTAS` in shared constants, enforced at creation under a scope lock (`lib/quota.ts`): 422 `details.reason = 'quota_exceeded'`. Sessions evict the least recently used one instead of refusing a sign-in. Pins and favorites already had caps. The invitation quota equals the listing limit. | `test/http/quotas.test.ts` (9 tests, all failing before the change), including 8 concurrent team creations with 3 free slots → exactly 3 succeed. |
| API-4 | Low      | Documentation | API conventions (envelopes, PATCH semantics, quotas, rate-limit headers, compatibility gate) were spread across code and ADRs.                                                                                                                                                                                                                    | New section "3.0 API conventions and limits" in `docs/architecture.md`.                                                                                                                                                                                                                        | Doc review.                                                                                                                                       |
| API-5 | Info     | Rate limits   | A route with several rate-limit rules reports the `RateLimit-*` headers of the last rule evaluated, not the tightest.                                                                                                                                                                                                                             | Accepted: only auth routes stack rules, and their 429s carry the correct `Retry-After`.                                                                                                                                                                                                        | Code review (`applyRateLimit`).                                                                                                                   |

## Verified properties

- **No 5xx for client mistakes.** For every org-scoped operation: a malformed id in any path
  parameter → 4xx with the error envelope (all 193 operations with id parameters); unknown body fields (including
  `organizationId` and `__proto__`) → 4xx on every write endpoint the seeded organization can address (more than 80 operations; mass-assignment defense; all
  bodies `.strict()`, the GitHub inbound webhook excepted by design); malformed JSON → 400, form
  bodies → 415, JSON arrays where objects are expected → 400.
- **Envelopes.** Every operation declares a tag, summary and operationId; every list endpoint with
  a `limit` caps it at 100 and pairs it with a keyset `cursor` (chat history uses
  `before`/`after` cursors, search is capped); no snake_case keys in any request or response schema.
- **Status codes.** Creates are 201, deletes 204 — except five deletes that return the updated
  aggregate (reactions, pins, watcher self-removal, state deletion with the number of moved issues),
  which are 200 with a body. Action endpoints (`/archive`, `/unarchive`, `/enable`, …) return the
  resource with 200; asynchronous email flows return 202.
- **Optimistic concurrency** on issues and other concurrently edited resources via `version`
  (409 `version_conflict`); idempotent issue creation with `Idempotency-Key` (REST) /
  `idempotencyKey` (GraphQL).
- **Rate limits.** Global per-principal budget (1 200/min, 300/min per anonymous IP) plus
  per-route rules; `RateLimit-Limit`/`RateLimit-Remaining` on every limited route, `Retry-After`
  on 429 and on 503.
- **GraphQL.** Depth, alias, root-field and cost limits (`src/graphql/limits.ts`), a dedicated
  cost budget per principal, DataLoader batching; the same services and authorization as REST.
- **Compatibility.** `docs/api/openapi.json` and `docs/api/schema.graphql` are committed; CI
  fails on removed operations, removed response fields, newly required inputs or narrowed enums
  (`src/http/api-compat.ts`, unit-tested).
- **CORS** allows only configured origins with credentials; request bodies are limited per route.

## Residual risks / follow-ups

- Quotas are global constants; a self-hosted operator who needs larger limits changes
  `QUOTAS` and redeploys (no per-organization overrides).
- Error messages are English; clients localize by `error.code` (the web app does).
