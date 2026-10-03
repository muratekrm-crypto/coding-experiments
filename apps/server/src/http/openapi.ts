import { z, type ZodType } from 'zod';
import { errorResponseSchema } from '@nexus/shared/contracts';
import type { AnyRoute } from './route';

/**
 * OpenAPI 3.1 document generated from the same route definitions that serve traffic, so the
 * documentation cannot drift from the implementation. tests/openapi.test.ts additionally
 * asserts that every registered Fastify route appears in the document and vice versa.
 */
type JsonSchema = Record<string, unknown>;

function toSchema(schema: ZodType, io: 'input' | 'output'): JsonSchema {
  const json = z.toJSONSchema(schema, {
    io,
    unrepresentable: 'any',
    target: 'openapi-3.0',
  }) as JsonSchema;
  delete json.$schema;
  return json;
}

function pathParams(schema: ZodType | undefined): Array<Record<string, unknown>> {
  if (!schema) return [];
  const json = toSchema(schema, 'input');
  const props = (json.properties ?? {}) as Record<string, JsonSchema>;
  return Object.entries(props).map(([name, s]) => ({
    name,
    in: 'path',
    required: true,
    schema: s,
  }));
}

function queryParams(schema: ZodType | undefined): Array<Record<string, unknown>> {
  if (!schema) return [];
  const json = toSchema(schema, 'input');
  const props = (json.properties ?? {}) as Record<string, JsonSchema>;
  const required = new Set((json.required as string[] | undefined) ?? []);
  return Object.entries(props).map(([name, s]) => ({
    name,
    in: 'query',
    required: required.has(name),
    schema: s,
  }));
}

export const toOpenApiPath = (url: string): string => url.replace(/:([A-Za-z0-9_]+)/g, '{$1}');

const ERROR_RESPONSES: Record<string, string> = {
  '400': 'Validation error',
  '401': 'Not authenticated',
  '403': 'Forbidden',
  '404': 'Not found',
  '409': 'Conflict',
  '429': 'Rate limited',
};

export function buildOpenApi(
  routes: readonly AnyRoute[],
  info: { version: string; serverUrl: string },
) {
  const paths: Record<string, Record<string, unknown>> = {};
  const errorSchema = toSchema(errorResponseSchema, 'output');

  for (const route of routes) {
    if (route.hidden) continue;
    const path = toOpenApiPath(route.url);
    const responses: Record<string, unknown> = {};
    for (const [status, schema] of Object.entries(route.response as Record<string, ZodType>)) {
      responses[status] =
        status === '204'
          ? { description: 'No content' }
          : {
              description: 'Success',
              content: { 'application/json': { schema: toSchema(schema, 'output') } },
            };
    }
    for (const [status, description] of Object.entries(ERROR_RESPONSES)) {
      if (status === '401' && route.auth === 'none') continue;
      responses[status] = {
        description,
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
      };
    }
    const op: Record<string, unknown> = {
      operationId: `${route.method.toLowerCase()}${path.replace(/[{}]/g, '').replace(/[^A-Za-z0-9]+(.)?/g, (_m, c: string | undefined) => (c ? c.toUpperCase() : ''))}`,
      summary: route.summary,
      tags: route.tags,
      parameters: [...pathParams(route.params), ...queryParams(route.query)],
      responses,
      security:
        route.auth === 'none'
          ? []
          : route.auth === 'optional'
            ? [{}, { cookieAuth: [] }, { bearerAuth: [] }]
            : [{ cookieAuth: [] }, { bearerAuth: [] }],
    };
    if (route.description) op.description = route.description;
    if (route.body) {
      op.requestBody = {
        required: true,
        content: {
          [route.consumes ?? 'application/json']: { schema: toSchema(route.body, 'input') },
        },
      };
    }
    paths[path] ??= {};
    paths[path][route.method.toLowerCase()] = op;
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'NEXUS API',
      version: info.version,
      description:
        'REST API for NEXUS. Authenticate with an API key (`Authorization: Bearer nxk_…`), an access token, or the browser session cookie (state-changing cookie requests require the `x-csrf-token` header). Errors use the envelope `{ error: { code, message, status, requestId, details? } }`. List endpoints use cursor pagination: pass `pageInfo.nextCursor` as `cursor`.',
    },
    servers: [{ url: info.serverUrl }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'API key (nxk_…) or access token',
        },
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'nx_at' },
      },
      schemas: { Error: errorSchema },
    },
    paths,
  };
}
