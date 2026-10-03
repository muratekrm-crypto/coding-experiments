-- Extensions required by the schema. Must run before the first schema migration because
-- trigram indexes (gin_trgm_ops) depend on pg_trgm.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
