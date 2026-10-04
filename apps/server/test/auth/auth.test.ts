import { and, desc, eq, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, registerUser, uniqueEmail, type TestApp } from '../helpers/app';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});

function cookieValue(
  res: { cookies: Array<{ name: string; value: string }> },
  name: string,
): string | undefined {
  return res.cookies.find((c) => c.name === name)?.value;
}

async function latestEmailToken(email: string, template: string): Promise<string> {
  const [last] = await t.ctx.db
    .select({ text: schema.emailOutbox.text })
    .from(schema.emailOutbox)
    .where(
      and(
        eq(schema.emailOutbox.toAddress, email),
        eq(schema.emailOutbox.template, template as never),
      ),
    )
    .orderBy(desc(schema.emailOutbox.createdAt))
    .limit(1);
  const m = last ? /token=([A-Za-z0-9_-]+)/.exec(last.text) : null;
  if (!m) throw new Error(`no ${template} token emailed to ${email}`);
  return decodeURIComponent(m[1]!);
}

describe('registration & login', () => {
  it('registers, returns tokens in body transport, and /me works', async () => {
    const u = await registerUser(t.app);
    const me = await apiClient(t.app).as(u).get('/api/v1/auth/me');
    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe(u.email);
    expect(me.json().user.emailVerified).toBe(false);
    expect(me.json().memberships).toEqual([]);
  });

  it('rejects duplicate emails case-insensitively', async () => {
    const email = uniqueEmail();
    await registerUser(t.app, { email });
    const res = await apiClient(t.app).post('/api/v1/auth/register', {
      email: email.toUpperCase(),
      password: 'another long password',
      name: 'X',
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('already_exists');
  });

  it('never stores plaintext passwords', async () => {
    const u = await registerUser(t.app);
    const [row] = await t.ctx.db.select().from(schema.users).where(eq(schema.users.id, u.id));
    expect(row!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row!.passwordHash).not.toContain(u.password);
  });

  it('login with wrong password returns a generic error, same as unknown email', async () => {
    const u = await registerUser(t.app);
    const wrong = await apiClient(t.app).post('/api/v1/auth/login', {
      email: u.email,
      password: 'wrong password!!',
    });
    const unknown = await apiClient(t.app).post('/api/v1/auth/login', {
      email: uniqueEmail('ghost'),
      password: 'wrong password!!',
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json().error.message).toBe(unknown.json().error.message);
  });

  it('rejects weak passwords and invalid payloads with field details', async () => {
    const res = await apiClient(t.app).post('/api/v1/auth/register', {
      email: 'not-an-email',
      password: 'short',
      name: '',
    });
    expect(res.statusCode).toBe(400);
    const paths = res.json().error.details.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(expect.arrayContaining(['body.email', 'body.password', 'body.name']));
  });

  it('rejects unknown fields (mass assignment)', async () => {
    const res = await apiClient(t.app).post('/api/v1/auth/register', {
      email: uniqueEmail(),
      password: 'long enough password',
      name: 'X',
      emailVerifiedAt: '2020-01-01',
    });
    expect(res.statusCode).toBe(400);
  });

  it('strips __proto__ keys from JSON bodies', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      headers: { 'content-type': 'application/json' },
      payload: '{"email":"a@b.co","password":"x","__proto__":{"polluted":true}}',
    });
    expect(res.statusCode).toBe(401);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('cookie sessions & CSRF', () => {
  it('sets httpOnly cookies and requires the CSRF header for unsafe cookie requests', async () => {
    const email = uniqueEmail();
    const reg = await apiClient(t.app).post('/api/v1/auth/register', {
      email,
      password: 'cookie password 123',
      name: 'Cookie',
    });
    expect(reg.statusCode).toBe(201);
    expect(reg.json().accessToken).toBeUndefined();
    const at = reg.cookies.find((c) => c.name === 'nx_at')!;
    const rt = reg.cookies.find((c) => c.name === 'nx_rt')!;
    const csrf = cookieValue(reg, 'nx_csrf')!;
    expect(at.httpOnly).toBe(true);
    expect(rt.httpOnly).toBe(true);
    expect(rt.path).toBe('/api/v1/auth');
    expect(at.sameSite).toBe('Lax');

    const cookieHeader = `nx_at=${at.value}; nx_csrf=${csrf}`;
    const get = await t.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: cookieHeader },
    });
    expect(get.statusCode).toBe(200);

    const noCsrf = await t.app.inject({
      method: 'PATCH',
      url: '/api/v1/account/profile',
      headers: { cookie: cookieHeader, 'content-type': 'application/json' },
      payload: '{"name":"New"}',
    });
    expect(noCsrf.statusCode).toBe(403);
    expect(noCsrf.json().error.code).toBe('csrf_failed');

    const withCsrf = await t.app.inject({
      method: 'PATCH',
      url: '/api/v1/account/profile',
      headers: { cookie: cookieHeader, 'content-type': 'application/json', 'x-csrf-token': csrf },
      payload: '{"name":"New"}',
    });
    expect(withCsrf.statusCode).toBe(200);
    expect(withCsrf.json().user.name).toBe('New');
  });
});

describe('refresh token rotation', () => {
  it('rotates, and detects reuse after the grace window by revoking the session', async () => {
    const u = await registerUser(t.app);
    const first = await apiClient(t.app).post('/api/v1/auth/refresh', {
      refreshToken: u.refreshToken,
    });
    expect(first.statusCode).toBe(200);
    const rotated = first.json().refreshToken as string;
    expect(rotated).toBeTruthy();
    expect(rotated).not.toBe(u.refreshToken);

    // Simulate the grace window having elapsed for the old token.
    await t.ctx.db.execute(
      sql`UPDATE refresh_tokens SET used_at = now() - interval '5 minutes' WHERE used_at IS NOT NULL AND session_id IN (SELECT id FROM sessions WHERE user_id = ${u.id})`,
    );
    const reuse = await apiClient(t.app).post('/api/v1/auth/refresh', {
      refreshToken: u.refreshToken,
    });
    expect(reuse.statusCode).toBe(401);

    // The whole session is gone: even the legitimately rotated token no longer works…
    const after = await apiClient(t.app).post('/api/v1/auth/refresh', { refreshToken: rotated });
    expect(after.statusCode).toBe(401);
    // …and access tokens bound to the session are rejected immediately.
    const me = await apiClient(t.app).as(u).get('/api/v1/auth/me');
    expect(me.statusCode).toBe(401);
  });

  it('tolerates simultaneous refreshes of the same token (multi-tab race)', async () => {
    const u = await registerUser(t.app);
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        apiClient(t.app).post('/api/v1/auth/refresh', { refreshToken: u.refreshToken }),
      ),
    );
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const tokens = new Set(results.map((r) => r.json().refreshToken));
    expect(tokens.size).toBe(3);
    const me = await apiClient(t.app)
      .as({ accessToken: results[2]!.json().accessToken })
      .get('/api/v1/auth/me');
    expect(me.statusCode).toBe(200);
  });
});

describe('email verification, reset, magic link', () => {
  it('verifies email with a single-use token', async () => {
    const u = await registerUser(t.app);
    const token = await latestEmailToken(u.email, 'verify_email');
    const ok = await apiClient(t.app).post('/api/v1/auth/verify-email', { token });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user.emailVerified).toBe(true);
    const again = await apiClient(t.app).post('/api/v1/auth/verify-email', { token });
    expect(again.statusCode).toBe(410);
  });

  it('password reset does not enumerate accounts and revokes all sessions', async () => {
    const u = await registerUser(t.app);
    const unknown = await apiClient(t.app).post('/api/v1/auth/password/forgot', {
      email: uniqueEmail('nobody'),
    });
    const known = await apiClient(t.app).post('/api/v1/auth/password/forgot', { email: u.email });
    expect(unknown.statusCode).toBe(202);
    expect(known.statusCode).toBe(202);
    const token = await latestEmailToken(u.email, 'password_reset');
    const reset = await apiClient(t.app).post('/api/v1/auth/password/reset', {
      token,
      password: 'a brand new password',
    });
    expect(reset.statusCode).toBe(200);
    expect((await apiClient(t.app).as(u).get('/api/v1/auth/me')).statusCode).toBe(401);
    const login = await apiClient(t.app).post('/api/v1/auth/login', {
      email: u.email,
      password: 'a brand new password',
    });
    expect(login.statusCode).toBe(200);
    const reuse = await apiClient(t.app).post('/api/v1/auth/password/reset', {
      token,
      password: 'another new password',
    });
    expect(reuse.statusCode).toBe(410);
  });

  it('signs in with a magic link exactly once', async () => {
    const u = await registerUser(t.app);
    await apiClient(t.app).post('/api/v1/auth/magic-link', { email: u.email });
    const token = await latestEmailToken(u.email, 'magic_link');
    const [a, b] = await Promise.all([
      apiClient(t.app).post('/api/v1/auth/magic-link/verify', { token, tokenTransport: 'body' }),
      apiClient(t.app).post('/api/v1/auth/magic-link/verify', { token, tokenTransport: 'body' }),
    ]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 410]);
  });
});

describe('device sessions', () => {
  it('lists sessions and logs out a single device', async () => {
    const u = await registerUser(t.app);
    const second = await apiClient(t.app).post('/api/v1/auth/login', {
      email: u.email,
      password: u.password,
      tokenTransport: 'body',
    });
    const list = await apiClient(t.app).as(u).get('/api/v1/account/sessions');
    expect(list.json().data).toHaveLength(2);
    const other = list.json().data.find((s: { current: boolean }) => !s.current);
    const del = await apiClient(t.app).as(u).delete(`/api/v1/account/sessions/${other.id}`);
    expect(del.statusCode).toBe(204);
    expect(
      (await apiClient(t.app).as({ accessToken: second.json().accessToken }).get('/api/v1/auth/me'))
        .statusCode,
    ).toBe(401);
    expect((await apiClient(t.app).as(u).get('/api/v1/auth/me')).statusCode).toBe(200);
  });

  it('cannot revoke another user’s session (404)', async () => {
    const a = await registerUser(t.app);
    const b = await registerUser(t.app);
    const bSessions = await apiClient(t.app).as(b).get('/api/v1/account/sessions');
    const res = await apiClient(t.app)
      .as(a)
      .delete(`/api/v1/account/sessions/${bSessions.json().data[0].id}`);
    expect(res.statusCode).toBe(404);
    expect((await apiClient(t.app).as(b).get('/api/v1/auth/me')).statusCode).toBe(200);
  });
});

describe('OAuth (dev provider)', () => {
  it('rejects callbacks whose state was started by another browser', async () => {
    const start = await t.app.inject({
      method: 'GET',
      url: '/api/v1/auth/oauth/dev/start?redirectTo=/inbox',
    });
    expect(start.statusCode).toBe(302);
    const loc = new URL(start.headers.location as string);
    const state = loc.searchParams.get('state')!;
    const code = Buffer.from(JSON.stringify({ email: uniqueEmail('sso') })).toString('base64url');
    const noBinding = await t.app.inject({
      method: 'GET',
      url: `/api/v1/auth/oauth/dev/callback?code=${code}&state=${state}`,
    });
    expect(noBinding.statusCode).toBe(302);
    expect(noBinding.headers.location).toContain('error=oauth_failed');
  });

  it('completes the flow and ignores absolute redirect targets', async () => {
    const start = await t.app.inject({
      method: 'GET',
      url: '/api/v1/auth/oauth/dev/start?redirectTo=https://evil.example/x',
    });
    const binding = cookieValue(start, 'nx_oauth')!;
    const state = new URL(start.headers.location as string).searchParams.get('state')!;
    const code = Buffer.from(
      JSON.stringify({ email: uniqueEmail('sso'), name: 'SSO User' }),
    ).toString('base64url');
    const cb = await t.app.inject({
      method: 'GET',
      url: `/api/v1/auth/oauth/dev/callback?code=${code}&state=${state}`,
      headers: { cookie: `nx_oauth=${binding}` },
    });
    expect(cb.statusCode).toBe(302);
    expect(cb.headers.location).toBe('http://localhost:3000/');
    expect(cookieValue(cb, 'nx_at')).toBeTruthy();
  });

  /** Sign in with the dev provider; returns the /me user. */
  async function ssoSignIn(email: string, startQuery: string) {
    const start = await t.app.inject({
      method: 'GET',
      url: `/api/v1/auth/oauth/dev/start?redirectTo=/&${startQuery}`,
    });
    expect(start.statusCode).toBe(302);
    const binding = cookieValue(start, 'nx_oauth')!;
    const state = new URL(start.headers.location as string).searchParams.get('state')!;
    const code = Buffer.from(JSON.stringify({ email, name: 'SSO Prefs' })).toString('base64url');
    const cb = await t.app.inject({
      method: 'GET',
      url: `/api/v1/auth/oauth/dev/callback?code=${code}&state=${state}`,
      headers: { cookie: `nx_oauth=${binding}` },
    });
    const me = await apiClient(t.app)
      .as({ accessToken: cookieValue(cb, 'nx_at')! })
      .get('/api/v1/auth/me');
    return me.json().user as { locale: string; timezone: string };
  }

  it('a new account takes the browser language and time zone (like registration)', async () => {
    const email = uniqueEmail('sso-prefs');
    const user = await ssoSignIn(email, 'locale=tr&timezone=Asia%2FTokyo');
    expect(user).toMatchObject({ locale: 'tr', timezone: 'Asia/Tokyo' });
    // An existing account keeps its profile: signing in again does not overwrite it.
    const again = await ssoSignIn(email, 'locale=en&timezone=America%2FNew_York');
    expect(again).toMatchObject({ locale: 'tr', timezone: 'Asia/Tokyo' });
  });

  it('ignores unusable language / time zone hints instead of failing the sign-in', async () => {
    const user = await ssoSignIn(uniqueEmail('sso-bad'), 'locale=xx&timezone=Mars%2FOlympus');
    expect(user).toMatchObject({ locale: 'en', timezone: 'UTC' });
  });
});
