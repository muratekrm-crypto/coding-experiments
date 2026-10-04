# GraphQL API

`POST /graphql` serves clients that need flexible reads across relations (an issue with its
team, state, assignee, labels, project, sub-issues and comments in one round trip). It is a second
transport over the **same services and authorization policy** as the REST API
([ADR 0009](../adr/0009-rest-and-graphql.md)): reads reuse the services' visibility-filtered
queries, mutations call the very same service functions as their REST routes (validation, events,
activity, audit and realtime are identical), and inputs are validated with the same zod contracts.

- Schema (SDL, generated from code): [`schema.graphql`](schema.graphql)
- Code: `apps/server/src/graphql/` (`index.ts` endpoint, `schema/` types, `loaders.ts`
  DataLoaders, `limits.ts` depth/alias/cost limits, `errors.ts` error contract)
- Tests: `apps/server/test/graphql/`

## Transport

| Aspect        | Behaviour                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Method        | `POST` only. `GET` (and anything else) → `405` with `Allow: POST`, so mutations never run via GET                                                                              |
| Body          | `application/json`: `{ "query": "...", "variables": { }, "operationName": "..." }` (`415` otherwise)                                                                           |
| Batching      | Not supported: a JSON array body → `400 BAD_REQUEST`                                                                                                                           |
| Caching       | `Cache-Control: no-store` (responses are per-user and permission-filtered)                                                                                                     |
| Request id    | `x-request-id` (honoured when sent, generated otherwise) is echoed as a header and in `extensions.requestId`; it is also the id recorded in audit entries written by mutations |
| Subscriptions | Not supported (realtime goes through the WebSocket gateway, see ADR 0006)                                                                                                      |

### HTTP status codes

| Status | When                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------- |
| `200`  | The operation executed. Field errors (e.g. `NOT_FOUND`, `FORBIDDEN`) are in `errors` next to partial `data` |
| `400`  | Malformed body, parse error, validation error, invalid variables, unknown operation, a query limit exceeded |
| `401`  | Not authenticated (whole request; `UNAUTHENTICATED`)                                                        |
| `403`  | Cookie session without a valid CSRF header (`FORBIDDEN`, `restCode: "csrf_failed"`)                         |
| `405`  | Method other than POST                                                                                      |
| `413`  | Body over 1 MiB, or query document over 16 KiB                                                              |
| `415`  | Body is not `application/json`                                                                              |
| `429`  | Rate limited (`Retry-After` header)                                                                         |
| `503`  | PostgreSQL/Redis unreachable while executing (`SERVICE_UNAVAILABLE`, `Retry-After: 5`), as in REST          |

## Authentication

Identical to REST (the shared Fastify authentication hook runs first):

1. **Organization API key** — `Authorization: Bearer nxk_…`. The key acts as its creator and is
   bound to its organization: `organization(id/slug)` of any other organization is `NOT_FOUND`
   (even if the creator is a member there) and `viewer.memberships` lists only the key's
   organization. **Scopes** are enforced by the shared policy exactly as in REST: `read` for
   queries, `issues:write` for issue and comment mutations (`FORBIDDEN` with a scope message
   otherwise). `markNotificationsRead` rejects API keys, like the REST inbox write routes.
2. **Access token** — `Authorization: Bearer <jwt>` (non-browser clients).
3. **Session cookie** — `nx_at`. Because every GraphQL request is a POST (and may mutate), cookie
   requests must send the double-submit CSRF header `x-csrf-token` equal to the `nx_csrf` cookie;
   otherwise `403 FORBIDDEN`.

Unauthenticated requests get **HTTP 401 for the whole request** with a single
`UNAUTHENTICATED` error (no partial execution, introspection included).

## Errors

```json
{
  "data": { "organization": { "issue": null } },
  "errors": [
    {
      "message": "Issue not found",
      "path": ["organization", "issue"],
      "locations": [{ "line": 1, "column": 40 }],
      "extensions": {
        "code": "NOT_FOUND",
        "restCode": "not_found",
        "status": 404,
        "requestId": "…"
      }
    }
  ],
  "extensions": { "requestId": "…", "cost": { "requested": 4, "limit": 5000 } }
}
```

`extensions.code` is stable. Service errors also carry `status` (the HTTP status REST would have
returned — the authorization parity tests compare it with REST) and `restCode` (the REST error
code), plus safe details:

| `code`                                                                             | REST equivalent                                      | Extra extensions                                                |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------- |
| `UNAUTHENTICATED`                                                                  | 401 `unauthenticated` / `session_expired`            |                                                                 |
| `FORBIDDEN`                                                                        | 403 `forbidden`, `csrf_failed`                       | `reason` (`insufficient_role`, `scope`…)                        |
| `NOT_FOUND`                                                                        | 404 (also for other tenants' ids and hidden objects) |                                                                 |
| `BAD_USER_INPUT`                                                                   | 400 `validation_error`, 422 `unprocessable`          | `issues: [{ path, message, code }]`, `reason` (e.g. `archived`) |
| `VERSION_CONFLICT`                                                                 | 409 `version_conflict`                               | `currentVersion`                                                |
| `CONFLICT`                                                                         | 409 `conflict` / `already_exists`                    |                                                                 |
| `RATE_LIMITED`                                                                     | 429                                                  | `retryAfterSeconds`                                             |
| `SERVICE_UNAVAILABLE`                                                              | 503 (database/Redis outage)                          |                                                                 |
| `INTERNAL_SERVER_ERROR`                                                            | 500                                                  | `requestId` (message is always generic)                         |
| `GRAPHQL_PARSE_FAILED`                                                             | —                                                    |                                                                 |
| `GRAPHQL_VALIDATION_FAILED`                                                        | —                                                    | `limit`, `value`, `max` for limit errors                        |
| `QUERY_TOO_COMPLEX`                                                                | —                                                    | `cost`, `maxCost`                                               |
| `BAD_REQUEST`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `METHOD_NOT_ALLOWED` | transport errors                                     |                                                                 |

Validation issue paths use GraphQL argument names: `input.title`, `input.labelIds.0`,
`filter.assigneeId`, `first`, `after`, `idempotencyKey`. Error **masking**: anything that is not a
service error is logged with its stack and returned as `"Internal server error"` with the request
id — no stack traces, SQL, constraint names or driver messages. In production, "Did you mean …?"
suggestions are removed from validation messages.

## Limits

| Limit               | Value                                                                                     | Error                                            |
| ------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Request body        | 1 MiB                                                                                     | `413 PAYLOAD_TOO_LARGE`                          |
| Query document      | 16 KiB                                                                                    | `413 PAYLOAD_TOO_LARGE`                          |
| Tokens              | 3,000 (parser aborts)                                                                     | `400 GRAPHQL_PARSE_FAILED`                       |
| Depth               | `GRAPHQL_MAX_DEPTH` (default 10), through fragments                                       | `400 GRAPHQL_VALIDATION_FAILED` `limit: "depth"` |
| Aliases             | 20 per operation (a fragment counts once per use)                                         | `limit: "aliases"`                               |
| Root fields         | 10 per operation                                                                          | `limit: "rootFields"`                            |
| Cost                | `GRAPHQL_MAX_COST` (default 5,000)                                                        | `400 QUERY_TOO_COMPLEX`                          |
| Page size (`first`) | 1–100, default 50 (same as REST `limit`)                                                  | `BAD_USER_INPUT` at `first`                      |
| Requests            | 600 / minute / principal (`RATE_LIMITS.graphql`)                                          | `429 RATE_LIMITED`                               |
| Cost budget         | 60,000 cost points / minute / principal (`RATE_LIMITS.graphqlCost`)                       | `429 RATE_LIMITED`                               |
| `search`            | REST search limit (60 / minute / principal)                                               | `RATE_LIMITED` on the field                      |
| Introspection       | on outside production; off when `NODE_ENV=production` (override: `GRAPHQL_INTROSPECTION`) | `GRAPHQL_VALIDATION_FAILED`                      |

**Cost model** (computed after variables are known, reported in `extensions.cost`): every object
— a field or a list item — costs 1 (a mutation field 10); scalars are free; a connection
multiplies the cost of its selection by `first` (default 50); plain lists multiply by a fixed size
estimate (e.g. `Issue.labels` 10, `Organization.teams` 30) or `limit` for `search`. Example:
`organization { issues(first: 100) { nodes { title assignee { name } labels { name } } } }` costs
`1 + 1 + 100 × (1 + 1 + 10)` = 1,202; 100 issues × 100 sub-issues each is rejected.
Rate-limit subjects are the API key when present, otherwise the user (as REST `by: 'principal'`).

## Pagination

Relay-style connections over the REST keyset cursors (ordering and cursor rules are the REST
list's): `edges { cursor node }`, `nodes`, `pageInfo { hasNextPage hasPreviousPage startCursor
endCursor }`. Pass `endCursor` (or any edge cursor) as `after`. Pagination is forward-only;
`hasPreviousPage` is true when the page was requested with `after`. Cursors are only valid for the
ordering they were issued for (`BAD_USER_INPUT` at `after` otherwise).

Nested connections (`Team.issues`, `Project.issues`, `Issue.children`, `Issue.comments`) are
batched across all parents in one query, so `teams { issues(first: 5) { … } }` does not run one
query per team. Their arguments apply to every parent.

## Performance

Every reference is resolved through per-request DataLoaders (users, teams, team roles, member
counts, issue counts per state type, workflow states, labels per issue and per team, projects,
project teams, progress, milestones, sub-issue counts, comment counts, relations, nested issue and
comment pages). Fetching 50 issues with assignee, creator, state, labels, project, team, parent,
relations, comment count and first comments takes the same number of SQL statements as fetching 5
(regression test: `test/graphql/n-plus-one.test.ts`, currently 21 statements including auth).

## Schema overview

```
Query
  viewer: Viewer!                               # user + memberships
  organization(id | slug): Organization         # NOT_FOUND for non-members / foreign API keys
Organization
  id name slug role icon memberCount createdAt
  teams(includeArchived, mine) team(key)
  members(first, after, q, role)                # emails hidden from guests/viewers
  labels(teamId, includeArchived)
  projects(first, after, filter, orderBy) project(id)
  issues(first, after, filter: IssueFilter, orderBy: IssueOrder) issue(id | identifier)
  spaces(includeArchived) documents(spaceId, parentId, …) document(id)
  notifications(first, after, filter, types, grouped) unreadNotificationCount
  search(query, types, teamId, projectId, limit)
Issue
  id identifier number title description(JSON) priority estimate dueDate startDate sortOrder
  state team assignee creator labels project milestone parent children(connection)
  subIssueCounts relations comments(connection) commentCount customFields recurrence
  version startedAt completedAt canceledAt archivedAt createdAt updatedAt url
Mutation
  createIssue(orgId, input, idempotencyKey): CreateIssuePayload { issue replayed }
  updateIssue(orgId, id, input { version, … }): Issue      # VERSION_CONFLICT on a stale version
  archiveIssue(orgId, id): Issue
  createComment(orgId, issueId, input): Comment
  updateComment(orgId, id, input): Comment
  deleteComment(orgId, id): DeleteCommentPayload { id }
  markNotificationsRead(orgId, ids | all, types): { updated }
```

Scalars: `DateTime` (ISO-8601 UTC), `Date` (`YYYY-MM-DD`), `JSON` (rich text is ProseMirror JSON,
validated with the REST rich-text schema on input). Enums use UPPER_CASE names
(`WorkflowStateType.STARTED`, `OrgRole.ADMIN`). Issue arguments accept a uuid or an identifier
(`ENG-42`). `url` fields are app paths including the org slug (`/acme/issue/ENG-42`), built with
the shared `orgRoutes` map.

## Examples

```graphql
query MyWork($org: ID!) {
  organization(id: $org) {
    issues(
      first: 20
      filter: { assigneeId: "me", stateTypes: [UNSTARTED, STARTED] }
      orderBy: { field: PRIORITY, direction: ASC }
    ) {
      nodes {
        identifier
        title
        url
        priority
        dueDate
        state {
          name
          type
        }
        labels {
          name
          color
        }
        project {
          name
          progress {
            percent
          }
        }
        comments(first: 3) {
          nodes {
            bodyText
            author {
              name
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
```

```graphql
mutation Retitle($org: ID!, $version: Int!) {
  updateIssue(orgId: $org, id: "ENG-42", input: { title: "New title", version: $version }) {
    id
    title
    version
  }
}
# stale version → errors[0].extensions = { code: "VERSION_CONFLICT", status: 409, currentVersion: 7 }
```

```graphql
mutation Comment($org: ID!) {
  createComment(
    orgId: $org
    issueId: "ENG-42"
    input: {
      body: {
        type: "doc"
        content: [{ type: "paragraph", content: [{ type: "text", text: "LGTM" }] }]
      }
    }
  ) {
    id
    createdAt
  }
  markNotificationsRead(orgId: $org, all: true) {
    updated
  }
}
```

```bash
curl -s https://api.example.com/graphql \
  -H "authorization: Bearer $NEXUS_API_KEY" -H 'content-type: application/json' \
  -d '{"query":"{ viewer { memberships { organizationId slug } } }"}'
```

## Schema changes (compatibility check)

The published SDL is generated from code and committed:

```bash
pnpm --filter @nexus/server graphql:schema   # rewrites docs/api/schema.graphql
```

`test/graphql/schema.test.ts` fails when the committed file differs from the code and lists any
breaking changes (`findBreakingChanges`) against the published version, so additive changes and
breaking changes are both visible in review. Prefer additive changes; deprecate
(`deprecationReason`) before removing.

## Differences from REST

- `Issue.project` (and `Milestone.project`) is `null` when the viewer cannot read the project;
  the REST issue summary still shows the project's name/icon. GraphQL exposes the full project,
  so it applies the project read rule.
- `Issue.description`, relations and comment threads are available on list items (REST returns
  them only on the issue detail); visibility rules are the same.
- Field-level results: one inaccessible object yields `null` plus an error while the rest of the
  query still succeeds (REST fails the whole request).
- `commentCount` (live comments including replies) has no REST counterpart.
