import type { RateLimitRule } from '@nexus/core';
import type { OrgContext } from '@nexus/core';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AuthState } from './auth.js';

/*
 * Route registry. Every REST endpoint is declared once with zod schemas for params,
 * query, body and response; the same declaration drives runtime validation, the
 * handler's static types and the generated OpenAPI document — they cannot drift apart.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * - `none`:     public endpoint, credentials ignored (health, inbound webhooks)
 * - `optional`: identifies the caller when credentials are present
 * - `user`:     any authenticated user (session only — API keys are org-bound)
 * - `org`:      authenticated member of the organization in the `:org` path segment
 */
export type AuthMode = 'none' | 'optional' | 'user' | 'org';

export interface HandlerInput<P, Q, B> {
  req: FastifyRequest;
  reply: FastifyReply;
  params: P;
  query: Q;
  body: B;
  auth: AuthState | null;
  /** Present for `org` routes. */
  org: OrgContext;
}

type Schema = z.ZodType;
type Out<S> = S extends z.ZodType ? z.output<S> : undefined;

export interface RouteDef<
  P extends Schema | undefined = Schema | undefined,
  Q extends Schema | undefined = Schema | undefined,
  B extends Schema | undefined = Schema | undefined,
> {
  method: HttpMethod;
  path: string;
  operationId: string;
  summary: string;
  tags: string[];
  auth: AuthMode;
  params?: P;
  query?: Q;
  body?: B;
  /** Success response body schema (documentation + contract tests). Omit for 204. */
  response?: Schema;
  /** Success status; defaults to 200 (204 when `response` is omitted). */
  status?: number;
  /** Additional per-route limit, keyed by caller (user/key) or IP. */
  rateLimit?: RateLimitRule;
  /** Body is not parsed as JSON (multipart uploads, signed raw webhooks). */
  rawBody?: 'multipart' | 'text';
  /** Document extra non-JSON success content (file downloads, redirects). */
  produces?: string;
  /** Excluded from the public OpenAPI document (dev tools). */
  internal?: boolean;
  /** Accepts API keys (default true for `org` routes). */
  apiKeys?: boolean;
  handler: (input: HandlerInput<Out<P>, Out<Q>, Out<B>>) => Promise<unknown>;
}

export type AnyRoute = RouteDef<Schema | undefined, Schema | undefined, Schema | undefined>;

export function route<
  P extends Schema | undefined = undefined,
  Q extends Schema | undefined = undefined,
  B extends Schema | undefined = undefined,
>(def: RouteDef<P, Q, B>): AnyRoute {
  return def as unknown as AnyRoute;
}

/** Common path-parameter schemas. */
export const orgParam = z.object({ org: z.string().min(1).max(64) });
export const idParam = (name: string) => z.object({ [name]: z.uuid() });
export const orgAnd = <S extends z.ZodRawShape>(shape: S) => orgParam.extend(shape);
