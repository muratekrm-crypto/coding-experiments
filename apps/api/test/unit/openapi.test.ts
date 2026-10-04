import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateOpenApiDocument, OPENAPI_DOCUMENT_PATH } from '../../src/http/openapi-spec.js';

/*
 * OpenAPI contract tests. The committed document must match what the code generates
 * (so every API change is a reviewed diff), and the document must be internally sound.
 */

type Operation = {
  operationId: string;
  security: unknown[];
  parameters: { name: string; in: string; required: boolean }[];
  responses: Record<string, unknown>;
  requestBody?: unknown;
};
type Doc = {
  openapi: string;
  info: { version: string };
  paths: Record<string, Record<string, Operation>>;
  components: { securitySchemes: Record<string, unknown>; schemas: Record<string, unknown> };
};

const generated = generateOpenApiDocument() as unknown as Doc;
const operations = Object.entries(generated.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, op]) => ({ path, method, op })),
);

describe('OpenAPI document', () => {
  it('matches the committed docs/api/openapi.json (run `pnpm --filter @nexus/api openapi`)', () => {
    const committed = JSON.parse(
      readFileSync(new URL(`../../../../${OPENAPI_DOCUMENT_PATH}`, import.meta.url), 'utf8'),
    ) as unknown;
    expect(committed).toEqual(generated);
  });

  it('is OpenAPI 3.1 with the documented security schemes', () => {
    expect(generated.openapi).toMatch(/^3\.1\./);
    expect(Object.keys(generated.components.securitySchemes).sort()).toEqual(
      ['apiKeyAuth', 'bearerAuth', 'cookieAuth'].sort(),
    );
    expect(generated.components.schemas['Error']).toBeDefined();
  });

  it('has unique operation ids', () => {
    const ids = operations.map((o) => o.op.operationId);
    expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('declares every path template parameter', () => {
    for (const { path, method, op } of operations) {
      const templated = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      const declared = op.parameters.filter((p) => p.in === 'path');
      expect(
        declared.map((p) => p.name).sort(),
        `${method.toUpperCase()} ${path}: path parameters`,
      ).toEqual([...templated].sort());
      expect(declared.every((p) => p.required)).toBe(true);
    }
  });

  it('documents a success response, and 401/403 for every authenticated operation', () => {
    for (const { path, method, op } of operations) {
      const codes = Object.keys(op.responses);
      // 2xx, or a 3xx for redirect endpoints (OAuth start/callback).
      expect(
        codes.some((c) => c.startsWith('2') || c.startsWith('3')),
        `${method} ${path}`,
      ).toBe(true);
      expect(codes, `${method} ${path}`).toEqual(expect.arrayContaining(['400', '404', '429']));
      if (op.security.length > 0) {
        expect(codes, `${method} ${path}`).toEqual(expect.arrayContaining(['401', '403']));
      }
    }
  });

  it('never exposes development-only or internal routes', () => {
    const paths = Object.keys(generated.paths);
    expect(paths.some((p) => p.startsWith('/api/v1/dev/'))).toBe(false);
    expect(paths).not.toContain('/metrics');
    expect(operations.some((o) => o.op.operationId.toLowerCase().includes('devoauth'))).toBe(false);
  });

  it('requires a request body schema for every write that takes one', () => {
    for (const { path, method, op } of operations) {
      if (!['post', 'put', 'patch'].includes(method) || !op.requestBody) continue;
      expect(op.requestBody, `${method} ${path}`).toMatchObject({ required: true });
    }
  });
});
