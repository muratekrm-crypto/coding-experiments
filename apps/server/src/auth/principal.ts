import type { ApiKeyScope, Locale } from '@nexus/shared';

/** The authenticated caller of a request or WebSocket connection. */
export interface Principal {
  userId: string;
  email: string;
  name: string;
  emailVerified: boolean;
  locale: Locale;
  timezone: string;
  /** Interactive session id (null for API keys). */
  sessionId: string | null;
  /** Present when authenticated with an organization API key. */
  apiKey: { id: string; organizationId: string; scopes: ApiKeyScope[] } | null;
  via: 'cookie' | 'bearer' | 'api_key';
}

export const COOKIE_ACCESS = 'nx_at';
export const COOKIE_REFRESH = 'nx_rt';
export const COOKIE_CSRF = 'nx_csrf';
/** Non-authoritative "a session probably exists" hint for page routing. */
export const COOKIE_SESSION_HINT = 'nx_sess';
export const CSRF_HEADER = 'x-csrf-token';
export const API_KEY_PREFIX = 'nxk_';
