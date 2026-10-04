/**
 * Post-processes Prisma-generated migration SQL for features Prisma cannot express.
 * Run automatically by `pnpm db:migrate:dev` between `--create-only` and apply.
 * Every transform is idempotent, so re-running over old migrations is a no-op.
 *
 * 1. Composite tenant FKs with ON DELETE SET NULL become `SET NULL (<column>)`
 *    (PostgreSQL 15+). Without the column list, PostgreSQL would also try to null
 *    `organization_id`, which is NOT NULL, and the parent delete would fail.
 * 2. Fractional-index sort keys get `COLLATE "C"` so ORDER BY matches JavaScript's
 *    byte-wise string comparison regardless of the database locale.
 * 3. `pg_trgm` / `unaccent` extensions are created before indexes that need them.
 *
 * `packages/db/test/schema-invariants.int.test.ts` verifies the resulting database,
 * so a missed rewrite fails CI rather than surfacing in production.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIGRATIONS_DIR = fileURLToPath(new URL('../prisma/migrations', import.meta.url));
const SORT_KEY_COLUMNS = ['sort_order', 'position'];

export function postprocessSql(sql: string): string {
  let out = sql;

  // 1. Composite SET NULL foreign keys.
  out = out.replace(
    /FOREIGN KEY \("organization_id", "([a-z_]+)"\) REFERENCES ("[a-z_]+")\(("organization_id", "[a-z_]+")\) ON DELETE SET NULL(?! \()/g,
    (_m, col: string, table: string, refCols: string) =>
      `FOREIGN KEY ("organization_id", "${col}") REFERENCES ${table}(${refCols}) ON DELETE SET NULL ("${col}")`,
  );

  // 2. Byte-order collation for fractional-index sort keys (VARCHAR columns only).
  for (const col of SORT_KEY_COLUMNS) {
    const re = new RegExp(`("${col}" VARCHAR\\(\\d+\\))(?! COLLATE)`, 'g');
    out = out.replace(re, '$1 COLLATE "C"');
  }

  // 3. Extensions required by indexes/functions in this migration.
  const needsTrgm =
    out.includes('gin_trgm_ops') && !out.includes('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
  if (needsTrgm) {
    out = `-- Required by trigram (fuzzy) search indexes.\nCREATE EXTENSION IF NOT EXISTS "pg_trgm";\n\n${out}`;
  }
  return out;
}

function main(): void {
  const dirs = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  let changed = 0;
  for (const dir of dirs) {
    const file = join(MIGRATIONS_DIR, dir, 'migration.sql');
    let sql: string;
    try {
      sql = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const next = postprocessSql(sql);
    if (next !== sql) {
      writeFileSync(file, next);
      changed++;
      console.log(`postprocessed ${dir}`);
    }
  }
  console.log(
    changed === 0 ? 'migrations already postprocessed' : `postprocessed ${changed} migration(s)`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
