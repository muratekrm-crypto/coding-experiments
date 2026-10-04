# REST API guide

The REST API lives under `/api/v1`. The OpenAPI 3.1 document is served at
`GET /api/v1/openapi.json` (snapshot: [openapi.json](openapi.json)); it is generated from the same
route definitions that serve traffic, so it cannot drift from the implementation. The
[GraphQL API](graphql.md) exposes the same services and authorization.

Every example below is executed, in order, by `apps/server/test/http/docs-examples.test.ts` against
a real organization (placeholders such as `{orgId}` are filled in; values saved from one response
are reused by later examples), so the examples cannot go stale.

## Authentication

- **API keys** (scripts, integrations): `Authorization: Bearer nxk_…`. A key belongs to one
  organization and carries scopes (`read`, `issues:write`, `projects:write`, `documents:write`,
  `chat:write`, `teams:write`, `admin`). It acts as its creator, limited by the scopes. Create one
  in **Settings → API keys**; the secret is shown once and only its hash is stored.
- **Browser sessions** use httpOnly cookies plus a CSRF header on writes; they are meant for the
  web app.

## Conventions

| Topic         | Convention                                                                                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resources     | `/api/v1/orgs/{orgId}/<collection>[/{id}][/<sub-collection or action>]`; JSON in camelCase                                                                      |
| Single result | `{ "data": { … } }`                                                                                                                                             |
| Lists         | `{ "data": [ … ], "pageInfo": { "nextCursor": "…", "hasMore": true } }` — keyset pagination: pass `cursor`, `limit` 1–100 (default 50)                          |
| Errors        | `{ "error": { "code", "message", "status", "requestId", "details"? } }`; 400 validation, 401, 403, 404 (also for resources you may not see), 409, 422, 429, 503 |
| Updates       | `PATCH` with at least one field; send the resource `version` to detect concurrent edits (409 `version_conflict`)                                                |
| Retries       | `Idempotency-Key` on issue creation returns the original issue for a repeated key                                                                               |
| Dates         | Instants as ISO-8601 UTC; calendar dates as `YYYY-MM-DD`                                                                                                        |
| Rate limits   | `RateLimit-Limit` / `RateLimit-Remaining` headers; 429 with `Retry-After`                                                                                       |

## Examples

### List teams

<!-- example: expect=200 save=teamId:data.0.id -->

```http
GET /api/v1/orgs/{orgId}/teams
Authorization: Bearer {apiKey}
```

### Create an issue (safe to retry)

<!-- example: expect=201 save=issueId:data.id,identifier:data.identifier,version:data.version -->

```http
POST /api/v1/orgs/{orgId}/issues
Authorization: Bearer {apiKey}
Content-Type: application/json
Idempotency-Key: 7c1e2a5e-docs-example-0001

{
  "teamId": "{teamId}",
  "title": "Checkout fails with an expired card",
  "priority": 2,
  "description": {
    "type": "doc",
    "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Steps to reproduce…" }] }]
  }
}
```

Repeating the request with the same `Idempotency-Key` returns the same issue instead of creating
a second one.

### Read it by its identifier

<!-- example: expect=200 -->

```http
GET /api/v1/orgs/{orgId}/issues/{identifier}
Authorization: Bearer {apiKey}
```

### Update with optimistic concurrency

<!-- example: expect=200 save=version:data.version -->

```http
PATCH /api/v1/orgs/{orgId}/issues/{issueId}
Authorization: Bearer {apiKey}
Content-Type: application/json

{ "priority": 1, "version": {version} }
```

Sending a stale `version` is rejected so that two people editing at once do not overwrite each
other silently:

<!-- example: expect=409 -->

```http
PATCH /api/v1/orgs/{orgId}/issues/{issueId}
Authorization: Bearer {apiKey}
Content-Type: application/json

{ "title": "Edited from a stale copy", "version": 1 }
```

### Create a sub-issue

<!-- example: expect=201 -->

```http
POST /api/v1/orgs/{orgId}/issues
Authorization: Bearer {apiKey}
Content-Type: application/json

{ "teamId": "{teamId}", "title": "Add a regression test for expired cards", "parentId": "{issueId}", "priority": 2 }
```

### Filter, sort and paginate

<!-- example: expect=200 save=nextCursor:pageInfo.nextCursor -->

```http
GET /api/v1/orgs/{orgId}/issues?teamId={teamId}&priorities=1,2&sort=priority&limit=1
Authorization: Bearer {apiKey}
```

Pass `pageInfo.nextCursor` back as `cursor` (URL-encoded) for the next page, with the same filters:

<!-- example: expect=200 -->

```http
GET /api/v1/orgs/{orgId}/issues?teamId={teamId}&priorities=1,2&sort=priority&limit=1&cursor={nextCursor}
Authorization: Bearer {apiKey}
```

### Comment

<!-- example: expect=201 -->

```http
POST /api/v1/orgs/{orgId}/issues/{issueId}/comments
Authorization: Bearer {apiKey}
Content-Type: application/json

{ "body": { "type": "doc", "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Reproduced on staging." }] }] } }
```

### Search

<!-- example: expect=200 -->

```http
GET /api/v1/orgs/{orgId}/search?q=checkout&types=issue&limit=10
Authorization: Bearer {apiKey}
```

Snippets contain only `<mark>` tags around matches; everything else is escaped.

### Subscribe a webhook endpoint (admin scope)

<!-- example: expect=201 -->

```http
POST /api/v1/orgs/{orgId}/webhooks
Authorization: Bearer {apiKey}
Content-Type: application/json

{ "url": "https://hooks.example.com/nexus", "events": ["issue.created", "issue.updated"], "description": "Docs example" }
```

The response contains the signing secret once. Each delivery carries `Nexus-Event-Id` and
`Nexus-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>`. Verify it
before trusting the payload, reject timestamps older than five minutes (replays) and deduplicate
on `Nexus-Event-Id` (delivery is at least once):

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyNexusSignature(secret: string, header: string, rawBody: string): boolean {
  const parts = Object.fromEntries(
    header.split(',').map((p) => p.trim().split('=') as [string, string]),
  );
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  const given = Buffer.from(parts.v1 ?? '', 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}
```

### Errors look the same everywhere

<!-- example: expect=400 -->

```http
POST /api/v1/orgs/{orgId}/issues
Authorization: Bearer {apiKey}
Content-Type: application/json

{ "teamId": "{teamId}", "title": "x", "organizationId": "00000000-0000-0000-0000-000000000000" }
```

```json
{
  "error": {
    "code": "validation_error",
    "message": "Invalid request body",
    "status": 400,
    "requestId": "01a1…",
    "details": { "issues": [{ "path": "body", "message": "Unrecognized key: \"organizationId\"" }] }
  }
}
```

Unknown fields are rejected rather than ignored, so a typo never silently does nothing.
