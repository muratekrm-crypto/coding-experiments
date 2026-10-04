import { z } from 'zod';
import type { AnyRoute } from './route.js';

/*
 * OpenAPI 3.1 document generated from the route registry (zod → JSON Schema). The
 * document is served at /api/v1/openapi.json and checked by contract tests.
 */

type JsonSchema = Record<string, unknown>;

function toSchema(schema: z.ZodType, io: 'input' | 'output'): JsonSchema {
  // OpenAPI 3.1 schemas are JSON Schema 2020-12, zod's default target.
  const json = z.toJSONSchema(schema, { io, unrepresentable: 'any' }) as JsonSchema;
  delete json['$schema'];
  return json;
}

function parametersFrom(schema: z.ZodType | undefined, location: 'path' | 'query'): JsonSchema[] {
  if (!schema) return [];
  const json = toSchema(schema, 'input');
  const props = (json['properties'] ?? {}) as Record<string, JsonSchema>;
  const required = new Set((json['required'] as string[] | undefined) ?? []);
  return Object.entries(props).map(([name, s]) => ({
    name,
    in: location,
    required: location === 'path' ? true : required.has(name),
    schema: s,
    ...(typeof s['description'] === 'string' ? { description: s['description'] } : {}),
  }));
}

const ERROR_SCHEMA: JsonSchema = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', example: 'VALIDATION_FAILED' },
        message: { type: 'string' },
        requestId: { type: 'string' },
        issues: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              path: { type: 'array', items: { oneOf: [{ type: 'string' }, { type: 'number' }] } },
              message: { type: 'string' },
            },
          },
        },
        details: { type: 'object', additionalProperties: true },
      },
    },
  },
};

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

export function buildOpenApi(
  routes: readonly AnyRoute[],
  info: { version: string; serverUrl: string },
): JsonSchema {
  const paths: Record<string, Record<string, JsonSchema>> = {};
  for (const r of routes) {
    if (r.internal) continue;
    const path = r.path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
    const status = r.status ?? (r.response ? 200 : 204);
    const security =
      r.auth === 'none'
        ? []
        : r.auth === 'optional'
          ? [{}, { cookieAuth: [] }, { bearerAuth: [] }]
          : r.auth === 'user'
            ? [{ cookieAuth: [] }, { bearerAuth: [] }]
            : [
                { cookieAuth: [] },
                { bearerAuth: [] },
                ...(r.apiKeys === false ? [] : [{ apiKeyAuth: [] }]),
              ];
    const op: JsonSchema = {
      operationId: r.operationId,
      summary: r.summary,
      tags: r.tags,
      security,
      parameters: [...parametersFrom(r.params, 'path'), ...parametersFrom(r.query, 'query')],
      responses: {
        [String(status)]: r.response
          ? {
              description: 'Success',
              content: { 'application/json': { schema: toSchema(r.response, 'output') } },
            }
          : r.produces
            ? {
                description: 'Success',
                content: { [r.produces]: { schema: { type: 'string', format: 'binary' } } },
              }
            : { description: 'Success (no content)' },
        ...(r.auth === 'none'
          ? {}
          : {
              '401': errorResponse('Missing or invalid credentials'),
              '403': errorResponse('Not allowed (or missing CSRF token)'),
            }),
        '400': errorResponse('Validation failed'),
        '404': errorResponse('Not found (also returned for resources the caller may not see)'),
        '429': errorResponse('Rate limited; see Retry-After'),
      },
    };
    if (r.body && !r.rawBody) {
      op['requestBody'] = {
        required: true,
        content: { 'application/json': { schema: toSchema(r.body, 'input') } },
      };
    } else if (r.rawBody === 'multipart') {
      op['requestBody'] = {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              properties: { file: { type: 'string', format: 'binary' } },
              required: ['file'],
            },
          },
        },
      };
    } else if (r.rawBody === 'text') {
      op['requestBody'] = {
        required: true,
        content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } },
      };
    }
    (paths[path] ??= {})[r.method.toLowerCase()] = op;
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'NEXUS API',
      version: info.version,
      description:
        'REST API for NEXUS. Browser sessions authenticate with HttpOnly cookies and must send the `x-csrf-token` header (value of the `nexus_csrf` cookie) on state-changing requests. Integrations use personal API keys (`Authorization: Bearer nxk_...`), restricted by scopes.',
    },
    servers: [{ url: info.serverUrl }],
    components: {
      securitySchemes: {
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'nexus_at' },
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        apiKeyAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Personal API key: `nxk_<prefix>_<secret>`',
        },
      },
      schemas: { Error: ERROR_SCHEMA },
    },
    paths,
  };
}
