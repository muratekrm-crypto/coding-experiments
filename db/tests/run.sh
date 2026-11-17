#!/usr/bin/env bash
# Creates the schema in an EMPTY database, loads the sample dataset (Demo AVM)
# and runs db/tests/constraints.sql against it.
#
# The connection comes from the standard PG* environment variables, e.g.
#   PGHOST=localhost PGUSER=postgres PGPASSWORD=… PGDATABASE=avm_test db/tests/run.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
load="$(mktemp)"
trap 'rm -f "$load"' EXIT

(cd "$root/pipeline" && python -m avm_pipeline.db.to_sql "$root/data/demo-avm" -o "$load")
psql -q -v ON_ERROR_STOP=1 -f "$root/db/schema.sql" -f "$load" -f "$root/db/tests/constraints.sql"
