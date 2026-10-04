import { describe, expect, it } from 'vitest';
import { Client, setupApi, uniqueEmail } from './support.js';

const env = await setupApi();

describe('authentication over HTTP', () => {
  it('registers, sets hardened cookies and returns the user', async () => {
    const client = new Client(env.app);
    const res = await client.post('/api/v1/auth/register', {
      email: uniqueEmail(),
      password: 'correct horse battery staple',
      name: 'Ada',
    });
    expect(res.statusCode).toBe(201);
    const access = res.cookies.find((c) => c.name === 'nexus_at');
    const refresh = res.cookies.find((c) => c.name === 'nexus_rt');
    const csrf = res.cookies.find((c) => c.name === 'nexus_csrf');
    expect(access).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    expect(refresh).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/api/v1/auth' });
    expect(csrf?.httpOnly).toBeFalsy();
    expect(res.json()).toMatchObject({ user: { name: 'Ada' }, csrfToken: csrf?.value });
    const me = await client.get('/api/v1/me');
    expect(me.statusCode).toBe(200);
    expect(me.json().name).toBe('Ada');
    expect(me.headers['cache-control']).toBe('no-store');
    expect(me.headers['x-content-type-options']).toBe('nosniff');
    expect(me.headers['x-request-id']).toBeTruthy();
  });

  it('rejects cookie-authenticated writes without a valid CSRF token', async () => {
    const client = new Client(env.app);
    await client.register();
    const token = client.csrf;
    client.csrf = null;
    const missing = await client.patch('/api/v1/me', { name: 'X' });
    expect(missing.statusCode).toBe(403);
    expect(missing.json().error.code).toBe('CSRF_FAILED');
    client.csrf = 'forged.token';
    expect((await client.patch('/api/v1/me', { name: 'X' })).statusCode).toBe(403);
    client.csrf = token;
    expect((await client.patch('/api/v1/me', { name: 'Grace' })).statusCode).toBe(200);
  });

  it('a CSRF token from another session is useless', async () => {
    const a = new Client(env.app);
    const b = new Client(env.app);
    await a.register();
    await b.register();
    a.csrf = b.csrf;
    a.cookies.set('nexus_csrf', b.csrf as string);
    expect((await a.patch('/api/v1/me', { name: 'Mallory' })).statusCode).toBe(403);
  });

  it('refresh rotates tokens; replaying an old refresh token after the grace period revokes the session', async () => {
    const client = new Client(env.app);
    await client.register();
    const oldRefresh = client.cookies.get('nexus_rt') as string;
    const refreshed = await client.post('/api/v1/auth/refresh');
    expect(refreshed.statusCode).toBe(200);
    expect(client.cookies.get('nexus_rt')).not.toBe(oldRefresh);
    await env.runtime.deps.db.refreshToken.updateMany({
      where: { usedAt: { not: null } },
      data: { usedAt: new Date(Date.now() - 3_600_000) },
    });
    const attacker = new Client(env.app);
    attacker.cookies.set('nexus_rt', oldRefresh);
    const replay = await attacker.post('/api/v1/auth/refresh');
    expect(replay.statusCode).toBe(401);
    expect(replay.json().error.code).toBe('REFRESH_TOKEN_REUSED');
    // The victim's session is gone too.
    const after = await client.post('/api/v1/auth/refresh');
    expect(after.statusCode).toBe(401);
  });

  it('uniform login errors and validation details', async () => {
    const client = new Client(env.app);
    const bad = await client.post('/api/v1/auth/login', {
      email: uniqueEmail(),
      password: 'whatever',
    });
    expect(bad.statusCode).toBe(401);
    expect(bad.json().error).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Incorrect email or password',
    });
    const invalid = await client.post('/api/v1/auth/register', {
      email: 'not-an-email',
      password: 'short',
      name: '',
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe('VALIDATION_FAILED');
    expect(
      invalid
        .json()
        .error.issues.map((i: { path: string[] }) => i.path[1])
        .sort(),
    ).toEqual(['email', 'name', 'password']);
    const malformed = await env.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      headers: { 'content-type': 'application/json' },
      payload: '{nope',
    });
    expect(malformed.statusCode).toBe(400);
  });

  it('logout revokes the session and clears cookies', async () => {
    const client = new Client(env.app);
    await client.register();
    const access = client.cookies.get('nexus_at') as string;
    expect((await client.post('/api/v1/auth/logout')).statusCode).toBe(204);
    expect(client.cookies.has('nexus_at')).toBe(false);
    const stale = await env.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { cookie: `nexus_at=${access}` },
    });
    expect(stale.statusCode).toBe(401);
  });

  it('unknown routes and organizations answer 404 without leaking existence', async () => {
    const client = new Client(env.app);
    const { orgSlug } = await client.register();
    const other = new Client(env.app);
    await other.register();
    expect((await other.get(`/api/v1/orgs/${orgSlug}`)).statusCode).toBe(404);
    expect((await other.get('/api/v1/orgs/does-not-exist')).statusCode).toBe(404);
    expect((await client.get('/api/v1/nope')).statusCode).toBe(404);
  });

  it('serves an OpenAPI document covering the routes', async () => {
    const res = await env.app.inject({ method: 'GET', url: '/api/v1/openapi.json' });
    expect(res.statusCode).toBe(200);
    const doc = res.json();
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.paths['/api/v1/auth/login'].post.operationId).toBe('login');
    expect(
      doc.paths['/api/v1/orgs/{org}/members'].get.parameters.some(
        (p: { name: string }) => p.name === 'org',
      ),
    ).toBe(true);
  });

  it('health and readiness', async () => {
    expect((await env.app.inject({ method: 'GET', url: '/healthz' })).json().status).toBe('ok');
    const ready = await env.app.inject({ method: 'GET', url: '/readyz' });
    expect(ready.statusCode).toBe(200);
    expect(ready.json().checks.database.ok).toBe(true);
  });
});
