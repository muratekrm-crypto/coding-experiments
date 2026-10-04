import { isApiErrorBody, type ErrorCode } from '@nexus/shared';

/**
 * Browser API client. Same-origin requests (Next rewrites /api to the API server), cookies
 * carry the session; state-changing requests send the double-submit CSRF header.
 * An expired access token triggers exactly one refresh (single-flight across concurrent
 * requests and, via BroadcastChannel, across tabs) and the request is retried once.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'network_error',
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Field errors keyed by field name (from validation_error details). */
  fieldErrors(): Record<string, string> {
    const issues =
      (this.details as { issues?: Array<{ path: string; message: string }> } | undefined)?.issues ??
      [];
    const out: Record<string, string> = {};
    for (const i of issues) {
      const field = i.path.split('.').slice(1).join('.') || i.path;
      out[field] ??= i.message;
    }
    return out;
  }
}

const CSRF_COOKIE = 'nx_csrf';
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
const NO_REFRESH_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
];

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

let csrfPromise: Promise<string> | null = null;
async function csrfToken(): Promise<string> {
  const existing = readCookie(CSRF_COOKIE);
  if (existing) return existing;
  csrfPromise ??= fetch('/api/v1/auth/csrf', { credentials: 'include' })
    .then((r) => r.json() as Promise<{ csrfToken: string }>)
    .then((b) => b.csrfToken)
    .finally(() => {
      csrfPromise = null;
    });
  return csrfPromise;
}

type Listener = () => void;
const sessionEndedListeners = new Set<Listener>();
/** Subscribe to "the session is gone" (refresh failed); the auth provider redirects to login. */
export function onSessionEnded(listener: Listener): () => void {
  sessionEndedListeners.add(listener);
  return () => sessionEndedListeners.delete(listener);
}

const authChannel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nexus-auth') : null;
let refreshPromise: Promise<boolean> | null = null;

/** Refresh the session once for all concurrent callers in this tab. */
export function refreshSession(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-csrf-token': await csrfToken() },
        body: '{}',
      });
      if (res.ok) authChannel?.postMessage({ type: 'refreshed' });
      return res.ok;
    } catch {
      return false;
    } finally {
      setTimeout(() => {
        refreshPromise = null;
      }, 0);
    }
  })();
  return refreshPromise;
}

authChannel?.addEventListener('message', (e: MessageEvent<{ type: string }>) => {
  if (e.data?.type === 'logout') sessionEndedListeners.forEach((l) => l());
});

export function broadcastLogout(): void {
  authChannel?.postMessage({ type: 'logout' });
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | string[] | null | undefined>;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** FormData uploads (multipart). */
  formData?: FormData;
  /** Let the request outlive the page (a save sent while the page is being unloaded). */
  keepalive?: boolean;
}

export function buildQuery(query: RequestOptions['query']): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) {
      if (v.length) params.set(k, v.join(','));
    } else params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON error */
  }
  if (isApiErrorBody(body)) {
    return new ApiError(
      res.status,
      body.error.code,
      body.error.message,
      body.error.details,
      body.error.requestId,
    );
  }
  return new ApiError(
    res.status,
    res.status >= 500 ? 'internal_error' : 'bad_request',
    res.statusText || 'Request failed',
  );
}

export async function api<T>(
  path: string,
  options: RequestOptions = {},
  retried = false,
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { ...options.headers };
  let body: BodyInit | undefined;
  if (options.formData) body = options.formData;
  else if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  if (!SAFE.has(method)) headers['x-csrf-token'] = await csrfToken();

  let res: Response;
  try {
    res = await fetch(path + buildQuery(options.query), {
      method,
      headers,
      body,
      credentials: 'include',
      signal: options.signal,
      ...(options.keepalive ? { keepalive: true } : {}),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'network_error', 'Network error — check your connection');
  }

  if (res.status === 401 && !retried && !NO_REFRESH_PATHS.some((p) => path.startsWith(p))) {
    if (await refreshSession()) return api<T>(path, options, true);
    sessionEndedListeners.forEach((l) => l());
  }
  if (res.status === 403 && !retried) {
    // A rotated/missing CSRF cookie: fetch a fresh one and retry once.
    const err = await toApiError(res.clone());
    if (err.code === 'csrf_failed') {
      document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
      return api<T>(path, options, true);
    }
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const http = {
  get: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) =>
    api<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: body ?? {} }),
  patch: <T>(path: string, body?: unknown, options?: Pick<RequestOptions, 'keepalive'>) =>
    api<T>(path, { ...options, method: 'PATCH', body: body ?? {} }),
  put: <T>(path: string, body?: unknown) => api<T>(path, { method: 'PUT', body: body ?? {} }),
  delete: <T = void>(path: string, body?: unknown) => api<T>(path, { method: 'DELETE', body }),
  upload: <T>(path: string, formData: FormData) => api<T>(path, { method: 'POST', formData }),
};

/** Org-scoped path helper: orgPath(orgId, 'issues', id) → /api/v1/orgs/<orgId>/issues/<id> */
export function orgPath(orgId: string, ...segments: Array<string | number>): string {
  return `/api/v1/orgs/${orgId}${segments.length ? '/' + segments.map((s) => encodeURIComponent(String(s))).join('/') : ''}`;
}
