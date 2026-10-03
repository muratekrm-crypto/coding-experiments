import { NextResponse, type NextRequest } from 'next/server';

/**
 * Edge proxy for page requests:
 *  1. Per-request CSP nonce (strict script policy; Next applies the nonce to its scripts).
 *  2. Optimistic routing: signed-out visitors of app pages are redirected to /login. This is a
 *     UX shortcut only — the API authorizes every request regardless.
 */
const PUBLIC_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/magic-link',
  '/invite',
  '/confirm-email-change',
  '/dev',
];

function isPublic(pathname: string): boolean {
  return (
    pathname === '/' || PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
}

function connectSources(): string {
  const ws =
    process.env.NEXT_PUBLIC_WS_ORIGIN ?? process.env.API_PUBLIC_URL ?? 'http://localhost:4000';
  try {
    const u = new URL(ws);
    const wsOrigin = `${u.protocol === 'https:' ? 'wss:' : 'ws:'}//${u.host}`;
    return `'self' ${wsOrigin} ${u.origin}`;
  } catch {
    return "'self'";
  }
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has('nx_sess') || request.cookies.has('nx_at');
  if (!hasSession && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV === 'development';
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    // Inline style attributes are required by positioning libraries (popovers, drag & drop, virtualization).
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data: https:`,
    `font-src 'self' data:`,
    `connect-src ${connectSources()}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|graphql|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
