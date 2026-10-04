# ADR 0012 — Search

PostgreSQL full-text search (`tsvector` generated columns, GIN indexes, `simple` configuration so
English and Turkish both work without stemming surprises) plus `pg_trgm` for fuzzy title matching,
behind a `SearchProvider` interface. Authorization is applied by the caller-provided scope (readable
team/space/channel/project ids), never delegated to the engine.

A dedicated engine (OpenSearch/Meilisearch/Typesense) can replace the provider by consuming outbox
events for indexing. Trigger: when benchmark p95 for representative queries exceeds 150 ms at the
target dataset size, or when relevance features (typo tolerance across all fields, synonyms) are required.
