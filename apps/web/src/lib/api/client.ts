/*
 * HTTP client for the NEXUS REST API (same origin, cookie session).
 *
 *  - State-changing requests carry the CSRF token from the readable `nexus_csrf`
 *    cookie in the `x-csrf-token` header.
 *  - An expired access token is refreshed once (single flight shared by concurrent
 *    requests) and the request retried; if the refresh fails the session is over and
 *    `onSessionEnded` listeners run (the app redirects to the login page).
 *  - Errors become `ApiError` with the server's machine-readable code.
 */

export interface ApiIssue {
  path: (string | number)[];
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues: ApiIssue[] = [],
    readonly details: Record<string, unknown> = {},
    readonly requestId: string | null = null,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Message for a specific form field, if the server reported one. */
  fieldError(field: string): string | undefined {
    return this.issues.find((i) => i.path[0] === field)?.message;
  }
}

export const API_BASE = '/api/v1';
const REFRESHABLE = new Set(['SESSION_EXPIRED', 'TOKEN_INVALID']);

type Query = Record<
  string,
  string | number | boolean | null | undefined | readonly (string | number)[]
>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** Do not attempt a refresh on 401 (auth endpoints themselves). */
  noRefresh?: boolean;
  /** Raw body (FormData uploads) instead of JSON. */
  formData?: FormData;
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
  }
  return null;
}

export function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) params.set(key, value.join(','));
    } else params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

const sessionEndedListeners = new Set<() => void>();
export function onSessionEnded(listener: () => void): () => void {
  sessionEndedListeners.add(listener);
  return () => sessionEndedListeners.delete(listener);
}

let refreshing: Promise<boolean> | null = null;

/** Rotates the session's tokens. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      // Let the next expiry trigger a new refresh.
      setTimeout(() => {
        refreshing = null;
      }, 0);
    }
  })();
  return refreshing;
}

async function toError(res: Response): Promise<ApiError> {
  let payload: {
    error?: {
      code?: string;
      message?: string;
      issues?: ApiIssue[];
      details?: Record<string, unknown>;
      requestId?: string;
    };
  } = {};
  try {
    payload = (await res.json()) as typeof payload;
  } catch {
    /* non-JSON error body */
  }
  const e = payload.error ?? {};
  const retryAfter = Number(res.headers.get('retry-after'));
  return new ApiError(
    res.status,
    e.code ?? `HTTP_${res.status}`,
    e.message ?? res.statusText,
    e.issues ?? [],
    e.details ?? {},
    e.requestId ?? res.headers.get('x-request-id'),
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  );
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method =
    options.method ?? (options.body !== undefined || options.formData ? 'POST' : 'GET');
  const headers: Record<string, string> = { accept: 'application/json' };
  let body: BodyInit | undefined;
  if (options.formData) body = options.formData;
  else if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const send = () =>
    fetch(buildUrl(path, options.query), {
      method,
      headers: { ...headers, ...(method !== 'GET' ? csrfHeader() : {}) },
      body,
      credentials: 'same-origin',
      signal: options.signal,
    });

  let res: Response;
  try {
    res = await send();
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Network error');
  }

  if (res.status === 401 && !options.noRefresh) {
    const error = await toError(res);
    if (!REFRESHABLE.has(error.code)) {
      sessionEndedListeners.forEach((l) => l());
      throw error;
    }
    if (!(await refreshSession())) {
      sessionEndedListeners.forEach((l) => l());
      throw error;
    }
    res = await send();
  }

  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) return (await res.text()) as T;
  return (await res.json()) as T;
}

/** The CSRF cookie may have rotated during a refresh: always read it fresh. */
function csrfHeader(): Record<string, string> {
  const csrf = readCookie('nexus_csrf');
  return csrf ? { 'x-csrf-token': csrf } : {};
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    apiRequest<T>(path, {
      method: 'GET',
      ...(query ? { query } : {}),
      ...(signal ? { signal } : {}),
    }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body: body ?? {} }),
  patch: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  delete: <T = void>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'DELETE', ...(body !== undefined ? { body } : {}) }),
  upload: <T>(path: string, form: FormData, query?: Query) =>
    apiRequest<T>(path, { method: 'POST', formData: form, ...(query ? { query } : {}) }),
};

/** Generates an idempotency key for create requests (clientMutationId). */
export function mutationId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
