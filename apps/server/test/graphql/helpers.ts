import { expect } from 'vitest';
import type { TestApp } from '../helpers/app';

/** Helpers for the GraphQL suites (requests go through app.inject like every other suite). */

export interface GqlError {
  message: string;
  path?: Array<string | number>;
  locations?: Array<{ line: number; column: number }>;
  extensions: { code: string; [key: string]: unknown };
}

export interface GqlResponse<T> {
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  data: T | null | undefined;
  errors: GqlError[];
  extensions: { requestId: string; cost?: { requested: number; limit: number } } | undefined;
  raw: string;
}

/** Response data is asserted structurally in tests (untyped transport, like apiClient.json()). */
type AnyData = any;

export async function gql<T = AnyData>(
  t: TestApp,
  auth: { accessToken: string } | null,
  query: string,
  variables?: Record<string, unknown>,
  headers: Record<string, string> = {},
): Promise<GqlResponse<T>> {
  const res = await t.app.inject({
    method: 'POST',
    url: '/graphql',
    headers: {
      'content-type': 'application/json',
      ...(auth ? { authorization: `Bearer ${auth.accessToken}` } : {}),
      ...headers,
    },
    payload: JSON.stringify({ query, ...(variables ? { variables } : {}) }),
  });
  const body = res.json() as {
    data?: T | null;
    errors?: GqlError[];
    extensions?: GqlResponse<T>['extensions'];
  };
  return {
    status: res.statusCode,
    headers: res.headers,
    data: body.data,
    errors: body.errors ?? [],
    extensions: body.extensions,
    raw: res.body,
  };
}

export const errorCodes = (res: { errors: GqlError[] }): string[] =>
  res.errors.map((e) => e.extensions.code);

/** Assert a successful execution without errors and return its data. */
export function ok<T>(res: GqlResponse<T>): T {
  expect(res.errors, JSON.stringify(res.errors)).toEqual([]);
  expect(res.status).toBe(200);
  return res.data as T;
}

/** Assert exactly one error with `code` (HTTP 200 execution error unless `status` given). */
export function expectError<T>(res: GqlResponse<T>, code: string, status = 200): GqlError {
  expect(res.status, res.raw).toBe(status);
  expect(errorCodes(res), res.raw).toEqual([code]);
  return res.errors[0]!;
}

export const ISSUE_FIELDS = `
  id identifier number title priority version
  state { id name type }
  team { id key }
  assignee { id name }
  labels { id name }
  project { id name }
`;
