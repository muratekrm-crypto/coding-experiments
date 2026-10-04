import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { findIntegrityViolations } from '../helpers/integrity';
import { rich, seedEveryResource, type Ids } from '../security/seed';

/**
 * Schema-driven API fuzzer. For every org-scoped write operation of the OpenAPI document,
 * request bodies are generated from the operation's JSON schema — mostly valid shapes, with ids
 * drawn from real resources of the organization (so foreign keys, cross-references and state
 * transitions are exercised), plus boundary values and malformed variants. Every response must be
 * a 2xx/4xx: a 5xx is a bug (unmapped constraint, unhandled edge case, crash).
 *
 * Deterministic (fixed seed per operation); failures print the operation and the body to replay.
 */

const RUNS = Number(process.env.FUZZ_RUNS ?? 12);
const SEED = Number(process.env.FUZZ_SEED ?? 20261004);

/** Operations excluded because they end the fixture (the org itself or its ownership). */
const EXCLUDED = new Set([
  'DELETE /api/v1/orgs/{orgId}',
  'POST /api/v1/orgs/{orgId}/transfer-ownership',
  'POST /api/v1/orgs/{orgId}/leave',
]);

type JsonSchema = {
  type?: string | string[];
  format?: string;
  enum?: unknown[];
  const?: unknown;
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
  $ref?: string;
};

let t: TestApp;
let org: OrgFixture;
let ids: Ids = {};
let spec: {
  paths: Record<
    string,
    Record<
      string,
      {
        requestBody?: { content?: Record<string, { schema?: JsonSchema }> };
        parameters?: Array<{ name: string; in: string; schema?: JsonSchema }>;
      }
    >
  >;
  components?: { schemas?: Record<string, JsonSchema> };
};

beforeAll(async () => {
  t = await createTestApp();
  org = await createOrgFixture(t, 'Fuzz Org');
  ({ ids } = await seedEveryResource(t, org));
  spec = (await t.app.inject({ method: 'GET', url: '/api/v1/openapi.json' })).json();
}, 120_000);

const resolve = (s: JsonSchema): JsonSchema =>
  s.$ref ? (spec.components?.schemas?.[s.$ref.split('/').pop()!] ?? {}) : s;

const dateOnly = fc
  .date({ min: new Date('2000-01-01'), max: new Date('2099-12-31'), noInvalidDate: true })
  .map((d) => d.toISOString().slice(0, 10));
const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0')}`);

/** Text that stresses validation: unicode, whitespace, markup, very long, empty. */
function text(min = 0, max = 200): fc.Arbitrary<string> {
  const cap = Math.min(max, 300);
  // fast-check biases towards short values: lengths near the limits get their own branches.
  return fc.oneof(
    {
      weight: 4,
      arbitrary: fc.string({ minLength: Math.max(min, 1), maxLength: Math.max(cap, 1) }),
    },
    {
      weight: 3,
      arbitrary: fc.string({
        minLength: Math.max(min, cap - 12, 1),
        maxLength: Math.max(cap, 1),
        size: 'max',
      }),
    },
    { weight: 2, arbitrary: fc.string({ unit: 'grapheme', minLength: min, maxLength: cap }) },
    {
      weight: 1,
      arbitrary: fc.constantFrom('', ' ', '\u0000', '<script>x</script>', "'; DROP TABLE x;--"),
    },
    // Exactly at and just over the limit.
    {
      weight: 1,
      arbitrary: fc.constantFrom('y'.repeat(Math.min(max, 100_000)), 'x'.repeat(max + 1)),
    },
  );
}

function uuid(): fc.Arbitrary<string> {
  const pool = Object.values(ids).filter((v): v is string => typeof v === 'string');
  pool.push(org.owner.id, org.member.id, org.guest.id, org.outsider.id);
  return fc.oneof(
    { weight: 8, arbitrary: fc.constantFrom(...pool) },
    { weight: 1, arbitrary: fc.uuid({ version: 7 }) },
    { weight: 1, arbitrary: fc.constantFrom('00000000-0000-0000-0000-000000000000') },
  );
}

/** Heuristics by property name for strings whose format lives in a zod refinement. */
function stringFor(name: string, s: JsonSchema): fc.Arbitrary<string> {
  if (s.format === 'uuid' || /Id$|^id$/.test(name)) return uuid();
  if (s.format === 'date-time') return fc.date({ noInvalidDate: true }).map((d) => d.toISOString());
  if (/date$|Date$|^from$|^to$|^due/.test(name)) return fc.oneof(dateOnly, text(0, 12));
  if (/color$/i.test(name))
    return fc.oneof({ weight: 4, arbitrary: hex }, { weight: 1, arbitrary: text(0, 9) });
  if (/email$/i.test(name)) return fc.oneof(fc.emailAddress(), text(0, 40));
  if (/url$/i.test(name))
    return fc.oneof(
      fc.webUrl({ validSchemes: ['https'] }),
      fc.constant('http://127.0.0.1/x'),
      text(0, 40),
    );
  if (name === 'slug') return fc.stringMatching(/^[a-z][a-z0-9-]{1,30}$/);
  if (name === 'key') return fc.stringMatching(/^[A-Z][A-Z0-9]{1,5}$/);
  if (name === 'emoji') return fc.constantFrom('👍', '🎉', 'x', '');
  if (/time ?zone/i.test(name)) return fc.constantFrom('UTC', 'Europe/Istanbul', 'Nowhere/City');
  return text(s.minLength ?? 0, s.maxLength ?? 200);
}

function arb(raw: JsonSchema, name = '', depth = 0): fc.Arbitrary<unknown> {
  const s = resolve(raw);
  const base = baseArb(s, name, depth);
  return s.nullable
    ? fc.oneof({ weight: 4, arbitrary: base }, { weight: 1, arbitrary: fc.constant(null) })
    : base;
}

function baseArb(s: JsonSchema, name: string, depth: number): fc.Arbitrary<unknown> {
  if (depth > 6) return fc.constant(null);
  if (s.const !== undefined) return fc.constant(s.const);
  if (s.enum) return fc.constantFrom(...s.enum);
  const branches = s.anyOf ?? s.oneOf;
  if (branches?.length) return fc.oneof(...branches.map((b) => arb(b, name, depth + 1)));
  if (s.allOf?.length) return arb(s.allOf[0]!, name, depth + 1);
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  switch (type) {
    case 'string':
      return stringFor(name, s);
    case 'integer': {
      const min = s.minimum ?? -1_000;
      const max = s.maximum ?? 1_000_000;
      return fc.oneof(
        { weight: 6, arbitrary: fc.integer({ min: Math.max(min, -1e9), max: Math.min(max, 1e9) }) },
        { weight: 1, arbitrary: fc.constantFrom(min - 1, max + 1, 0, -1, 2 ** 31) },
      );
    }
    case 'number': {
      const min = s.minimum ?? -1e6;
      const max = s.maximum ?? 1e6;
      return fc.oneof(
        { weight: 6, arbitrary: fc.double({ min, max, noNaN: true, noDefaultInfinity: true }) },
        { weight: 1, arbitrary: fc.constantFrom(min - 1, max + 1, 0, -0, 1e308) },
      );
    }
    case 'boolean':
      return fc.boolean();
    case 'array': {
      const item = s.items ? arb(s.items, name.replace(/s$/, ''), depth + 1) : fc.anything();
      return fc.array(item, {
        minLength: s.minItems ?? 0,
        maxLength: Math.min(s.maxItems ?? 5, 5),
      });
    }
    case 'object': {
      const props = s.properties ?? {};
      const required = new Set(s.required ?? []);
      const record: Record<string, fc.Arbitrary<unknown>> = {};
      for (const [key, value] of Object.entries(props)) record[key] = arb(value, key, depth + 1);
      if (Object.keys(record).length === 0) {
        return typeof s.additionalProperties === 'object'
          ? fc.dictionary(
              fc.string({ minLength: 1, maxLength: 8 }),
              arb(s.additionalProperties, name, depth + 1),
              {
                maxKeys: 3,
              },
            )
          : fc.constant({});
      }
      return fc.record(record, {
        requiredKeys: Object.keys(record).filter((k) => required.has(k)),
      });
    }
    default:
      // Untyped (e.g. rich text documents validated by a custom schema).
      return fc.oneof(
        { weight: 4, arbitrary: fc.string({ maxLength: 40 }).map((x) => rich(x || 'hello')) },
        { weight: 1, arbitrary: fc.jsonValue({ maxDepth: 3 }) },
      );
  }
}

function fill(path: string): string | null {
  let missing = false;
  const url = path.replace(/\{(\w+)\}/g, (_, n: string) => {
    if (n === 'orgId') return org.orgId;
    if (n === 'emoji') return encodeURIComponent('👍');
    const v = ids[n];
    if (!v) missing = true;
    return v ?? '';
  });
  return missing ? null : url;
}

describe('API fuzzing', () => {
  it('no generated request body makes any org-scoped write operation answer 5xx', async () => {
    const api = apiClient(t.app).as(org.owner);
    const failures: string[] = [];
    let operations = 0;
    let requests = 0;
    const statuses = new Map<number, number>();
    for (const [path, methods] of Object.entries(spec.paths)) {
      if (!path.startsWith('/api/v1/orgs/{orgId}')) continue;
      for (const [method, op] of Object.entries(methods)) {
        const key = `${method.toUpperCase()} ${path}`;
        const schema = op.requestBody?.content?.['application/json']?.schema;
        if (!schema || EXCLUDED.has(key)) continue;
        const url = fill(path);
        if (!url) continue;
        operations++;
        const samples = fc.sample(arb(schema, 'body'), { numRuns: RUNS, seed: SEED + operations });
        for (const body of samples) {
          requests++;
          const res = await api.request(method.toUpperCase(), url, body);
          statuses.set(res.statusCode, (statuses.get(res.statusCode) ?? 0) + 1);
          if (res.statusCode >= 500) {
            failures.push(
              `${res.statusCode} ${key}\n  body: ${JSON.stringify(body).slice(0, 600)}`,
            );
            break; // one reproduction per operation is enough
          }
        }
      }
    }
    // Visibility: how much of the API the fuzzer reached and with which outcomes.
    console.info(
      `fuzzed ${operations} operations with ${requests} requests; statuses ${JSON.stringify(Object.fromEntries(statuses))}`,
    );
    expect(operations).toBeGreaterThan(80);
    expect(failures, failures.join('\n')).toEqual([]);
  }, 600_000);

  it('no generated query string makes any org-scoped read operation answer 5xx', async () => {
    const api = apiClient(t.app).as(org.owner);
    const failures: string[] = [];
    let operations = 0;
    let requests = 0;
    const cursorish = fc.oneof(
      fc.string({ maxLength: 40 }),
      fc.base64String({ maxLength: 60 }),
      // Well-formed cursors carrying hostile keys.
      fc
        .record({
          k: fc.oneof(fc.string(), fc.integer(), fc.double(), fc.constant(null)),
          id: fc.string(),
        })
        .map((c) => Buffer.from(JSON.stringify(c)).toString('base64url')),
    );
    for (const [path, methods] of Object.entries(spec.paths)) {
      if (!path.startsWith('/api/v1/orgs/{orgId}')) continue;
      const op = methods.get;
      const query = (op?.parameters ?? []).filter((p) => p.in === 'query');
      if (!op || query.length === 0) continue;
      const url = fill(path);
      if (!url) continue;
      operations++;
      const record: Record<string, fc.Arbitrary<unknown>> = {};
      for (const p of query)
        record[p.name] = p.name === 'cursor' ? cursorish : arb(p.schema ?? {}, p.name);
      const samples = fc.sample(fc.record(record, { requiredKeys: [] }), {
        numRuns: RUNS,
        seed: SEED + operations,
      });
      for (const params of samples) {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(params)) {
          if (v === undefined) continue;
          qs.set(
            k,
            Array.isArray(v) ? v.join(',') : typeof v === 'object' ? JSON.stringify(v) : String(v),
          );
        }
        requests++;
        const res = await api.get(`${url}?${qs.toString()}`);
        if (res.statusCode >= 500) {
          failures.push(`${res.statusCode} GET ${path}?${qs.toString().slice(0, 500)}`);
          break;
        }
      }
    }
    console.info(`fuzzed ${operations} read operations with ${requests} requests`);
    expect(operations).toBeGreaterThan(40);
    expect(failures, failures.join('\n')).toEqual([]);
  }, 600_000);

  it('the fuzzed organization is still consistent (integrity audit)', async () => {
    expect(await findIntegrityViolations(t.ctx.db, { orgIds: [org.orgId] })).toEqual([]);
  });
});
