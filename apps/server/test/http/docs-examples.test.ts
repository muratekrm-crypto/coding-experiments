import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { signWebhookPayload } from '../../src/modules/webhooks/signature';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

/**
 * Executes the examples of docs/api/rest.md, in order, against a real organization: every
 * ```http block preceded by `<!-- example: expect=<status> save=<name>:<json.path>,… -->` is sent
 * with placeholders filled in (`{orgId}`, `{apiKey}`, and values saved from earlier responses),
 * and must answer the documented status. The webhook verification snippet is run against
 * signatures produced by the server's signing code.
 */
const DOC = readFileSync(join(import.meta.dirname, '../../../../docs/api/rest.md'), 'utf8');

interface Example {
  title: string;
  expect: number;
  save: Array<{ name: string; path: string }>;
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

function parseExamples(doc: string): Example[] {
  const re = /<!-- example: ([^>]*?) -->\s*```http\n([\s\S]*?)```/g;
  const examples: Example[] = [];
  for (const m of doc.matchAll(re)) {
    const attrs = Object.fromEntries(
      m[1]!.split(/\s+/).map((kv) => kv.split('=') as [string, string]),
    );
    const [head, ...rest] = m[2]!.split('\n\n');
    const [requestLine, ...headerLines] = head!.split('\n');
    const [method, url] = requestLine!.split(' ') as [string, string];
    const headers: Record<string, string> = {};
    for (const line of headerLines) {
      const i = line.indexOf(':');
      headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
    }
    const body = rest.join('\n\n').trim() || undefined;
    const title = doc.slice(0, m.index).split('\n### ').pop()!.split('\n')[0]!;
    examples.push({
      title,
      expect: Number(attrs.expect),
      save: (attrs.save ?? '')
        .split(',')
        .filter(Boolean)
        .map((s) => {
          const [name, path] = s.split(':') as [string, string];
          return { name, path };
        }),
      method,
      url,
      headers,
      body,
    });
  }
  return examples;
}

const at = (value: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>((v, key) => (v as Record<string, unknown> | undefined)?.[key], value);

let t: TestApp;
let f: OrgFixture;
const vars: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Docs Examples Org');
  const key = await apiClient(t.app)
    .as(f.owner)
    .post(`/api/v1/orgs/${f.orgId}/api-keys`, {
      name: 'Docs examples',
      scopes: ['read', 'issues:write', 'admin'],
    });
  expect(key.statusCode, key.body).toBe(201);
  vars.orgId = f.orgId;
  vars.apiKey = key.json().data.key;
}, 60_000);

describe('docs/api/rest.md examples', () => {
  const examples = parseExamples(DOC);

  it('the guide has examples to run', () => {
    expect(examples.length).toBeGreaterThanOrEqual(10);
  });

  it('every example answers its documented status, in order', async () => {
    const fill = (text: string) =>
      text.replace(/\{(\w+)\}/g, (whole, name: string) => vars[name] ?? whole);
    for (const ex of examples) {
      const url = fill(ex.url);
      expect(url, `${ex.title}: unresolved placeholder`).not.toMatch(/\{\w+\}/);
      const res = await t.app.inject({
        method: ex.method as 'GET',
        url,
        headers: Object.fromEntries(Object.entries(ex.headers).map(([k, v]) => [k, fill(v)])),
        payload: ex.body ? fill(ex.body) : undefined,
      });
      expect(res.statusCode, `${ex.title}: ${res.body.slice(0, 300)}`).toBe(ex.expect);
      for (const { name, path } of ex.save) {
        const value = at(res.json(), path);
        expect(value ?? null, `${ex.title}: ${path}`).not.toBeNull();
        vars[name] = encodeURIComponent(String(value));
      }
    }
  });

  it('the webhook verification snippet accepts genuine signatures and rejects tampering and replays', () => {
    const snippet = DOC.match(/```ts\n([\s\S]*?verifyNexusSignature[\s\S]*?)```/)?.[1];
    expect(snippet).toBeTruthy();
    const js = ts.transpileModule(snippet!, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const module = { exports: {} as Record<string, unknown> };
    vm.runInNewContext(js, {
      module,
      exports: module.exports,
      require: createRequire(import.meta.url),
      Buffer,
      Date,
      Number,
      Math,
      Object,
    });
    const verify = module.exports.verifyNexusSignature as (
      secret: string,
      header: string,
      body: string,
    ) => boolean;
    const secret = 'whsec_docs_example';
    const body = JSON.stringify({ id: 'evt_1', type: 'issue.created' });
    const header = signWebhookPayload(secret, body);
    expect(verify(secret, header, body)).toBe(true);
    expect(verify(secret, header, body.replace('created', 'deleted'))).toBe(false);
    expect(verify('whsec_other', header, body)).toBe(false);
    const old = signWebhookPayload(secret, body, {
      timestamp: Math.floor(Date.now() / 1000) - 3600,
    });
    expect(verify(secret, old, body)).toBe(false);
  });
});
