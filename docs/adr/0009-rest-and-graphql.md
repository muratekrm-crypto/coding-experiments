# ADR 0009 — REST and GraphQL

## Decision

- **REST is primary**: resource-oriented, org-scoped paths, zod-validated input and output, uniform
  error envelope, keyset pagination. Routes are declared with `defineRoute`, and the **OpenAPI 3.1
  document is generated from those declarations** (`/api/v1/openapi.json`), so docs cannot drift.
- **GraphQL** (`/graphql`) serves clients that need flexible reads across relations. It calls the
  same service and authorization layer as REST; DataLoader batches lookups per request; depth, alias
  and cost limits, disabled introspection in production and masked errors protect it.

## Consequences

- Business rules live in services, not transports; a behaviour difference between REST and GraphQL is a bug unless documented in docs/reviews/api-review.md.
- GraphQL endpoint contract (auth, limits, error codes, examples, and its documented differences from REST): [docs/api/graphql.md](../api/graphql.md); published SDL: [docs/api/schema.graphql](../api/schema.graphql).
