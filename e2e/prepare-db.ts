/** Recreate the dedicated E2E database and apply migrations (run before `playwright test`). */
import pg from 'pg';
import { runMigrations } from '../packages/db/src/migrate';

const url = process.env.E2E_DATABASE_URL ?? 'postgres://nexus:nexus@localhost:5432/nexus_e2e';
const target = new URL(url);
const name = target.pathname.slice(1);
const admin = new URL(url);
admin.pathname = '/postgres';
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await client.query(`CREATE DATABASE "${name}"`);
await client.end();
await runMigrations(url);
console.log(`E2E database ${name} ready`);
