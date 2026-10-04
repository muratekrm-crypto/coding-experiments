import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { EMAIL_TEMPLATES, LOCALES } from '@nexus/shared';
import { notificationsContract as C } from '@nexus/shared/contracts';
import { z } from 'zod';
import { extractLinks } from '../../src/modules/dev/routes';
import { apiClient, createTestApp, registerUser, uniqueEmail } from '../helpers/app';

describe('dev email previews (enabled outside production)', () => {
  it('lists, filters, shows and clears emails; hidden from OpenAPI', async () => {
    const t = await createTestApp();
    expect(t.ctx.env.devRoutes).toBe(true);
    const api = apiClient(t.app);
    const email = uniqueEmail('preview');
    await registerUser(t.app, { email, name: 'Preview Person' });
    const other = await registerUser(t.app);

    const list = await api.get(`/api/v1/dev/emails?to=${encodeURIComponent(email.toUpperCase())}`);
    expect(list.statusCode).toBe(200);
    const items = z.object({ data: z.array(C.devEmailSummarySchema) }).parse(list.json()).data;
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items.every((i) => i.to === email)).toBe(true);
    const verify = items.find((i) => i.template === 'verify_email')!;
    expect(verify.subject).toBe('Verify your email address');

    const all = (await api.get('/api/v1/dev/emails?limit=100')).json().data as Array<{
      to: string;
    }>;
    expect(all.some((i) => i.to === other.email)).toBe(true);

    const detail = await api.get(`/api/v1/dev/emails/${verify.id}`);
    expect(detail.statusCode).toBe(200);
    const d = z.object({ data: C.devEmailSchema }).parse(detail.json()).data;
    expect(d.html).toContain('<!doctype html>');
    expect(d.links.some((l) => l.startsWith('http://localhost:3000/verify-email?token='))).toBe(
      true,
    );
    // The link works end to end: verifying with the previewed token succeeds.
    const token = new URL(d.links.find((l) => l.includes('/verify-email'))!).searchParams.get(
      'token',
    );
    const verified = await api.post('/api/v1/auth/verify-email', { token });
    expect(verified.statusCode).toBe(200);
    expect(verified.json().user.emailVerified).toBe(true);

    expect((await api.get(`/api/v1/dev/emails/${crypto.randomUUID()}`)).statusCode).toBe(404);
    expect((await api.get('/api/v1/dev/emails/not-a-uuid')).statusCode).toBe(400);
    expect((await api.get('/api/v1/dev/emails?limit=1000')).statusCode).toBe(400);

    // Clear one recipient, then everything.
    expect(
      (await api.delete(`/api/v1/dev/emails?to=${encodeURIComponent(email)}`)).statusCode,
    ).toBe(204);
    expect(
      (await api.get(`/api/v1/dev/emails?to=${encodeURIComponent(email)}`)).json().data,
    ).toEqual([]);
    expect(
      (await api.get(`/api/v1/dev/emails?to=${encodeURIComponent(other.email)}`)).json().data
        .length,
    ).toBeGreaterThan(0);
    expect((await api.delete('/api/v1/dev/emails')).statusCode).toBe(204);
    expect((await api.get('/api/v1/dev/emails')).json().data).toEqual([]);

    const openapi = (await api.get('/api/v1/openapi.json')).json() as {
      paths: Record<string, unknown>;
    };
    expect(Object.keys(openapi.paths).some((p) => p.startsWith('/api/v1/dev'))).toBe(false);
    expect(Object.keys(openapi.paths)).toContain('/api/v1/orgs/{orgId}/notifications');
  });

  it('HTML previews: sent emails, one email in a sandboxed frame, every template in every locale', async () => {
    const t = await createTestApp();
    const email = uniqueEmail('html-preview');
    await registerUser(t.app, { email, name: '<script>alert(1)</script> Mallory' });
    const api = apiClient(t.app);
    const [summary] = (await api.get(`/api/v1/dev/emails?to=${encodeURIComponent(email)}`)).json()
      .data as Array<{ id: string }>;

    const list = await api.get('/dev/emails');
    expect(list.statusCode).toBe(200);
    expect(list.headers['content-type']).toMatch(/^text\/html/);
    expect(list.headers['content-security-policy']).toContain("default-src 'none'");
    expect(list.body).toContain(`href="/dev/emails/${summary!.id}"`);
    expect(list.body).toContain(email);

    const detail = await api.get(`/dev/emails/${summary!.id}`);
    expect(detail.statusCode).toBe(200);
    // The email HTML is only ever inside a sandboxed srcdoc (escaped once more); no live markup.
    expect(detail.body).toMatch(/<iframe sandbox title="[^"]*" srcdoc="/);
    expect(detail.body).not.toContain('<script>');
    expect(detail.body).toContain('&amp;lt;script&amp;gt;');
    expect(detail.body).toMatch(/href="http:\/\/localhost:3000\/verify-email\?token=/);
    expect((await api.get(`/dev/emails/${crypto.randomUUID()}`)).statusCode).toBe(404);
    expect((await api.get('/dev/emails/not-a-uuid')).statusCode).toBe(404);

    const gallery = await api.get('/dev/email-templates');
    expect(gallery.statusCode).toBe(200);
    for (const template of EMAIL_TEMPLATES)
      for (const locale of LOCALES) expect(gallery.body).toContain(`${template} · ${locale}`);
    expect(gallery.body.match(/<iframe sandbox /g)).toHaveLength(
      EMAIL_TEMPLATES.length * LOCALES.length,
    );
  });

  it('extracts unique absolute links from text bodies', () => {
    expect(
      extractLinks(
        'Open: https://a.test/x?token=1\n\nOr http://b.test/y (https://a.test/x?token=1)',
      ),
    ).toEqual(['https://a.test/x?token=1', 'http://b.test/y']);
  });
});

describe('dev email previews (disabled)', () => {
  it('DEV_ROUTES=false → 404 everywhere', async () => {
    const t = await createTestApp({ env: { DEV_ROUTES: 'false' } });
    const api = apiClient(t.app);
    expect(t.ctx.env.devRoutes).toBe(false);
    expect((await api.get('/api/v1/dev/emails')).statusCode).toBe(404);
    expect((await api.get(`/api/v1/dev/emails/${crypto.randomUUID()}`)).statusCode).toBe(404);
    expect((await api.delete('/api/v1/dev/emails')).statusCode).toBe(404);
    expect((await api.get('/dev/emails')).statusCode).toBe(404);
    expect((await api.get('/dev/email-templates')).statusCode).toBe(404);
  });

  it('production configuration forces dev routes off even when DEV_ROUTES=true', async () => {
    const t = await createTestApp({
      env: {
        NODE_ENV: 'production',
        // Production refuses placeholder secrets: use random ones.
        JWT_SECRET: randomBytes(32).toString('hex'),
        ENCRYPTION_KEY: randomBytes(32).toString('hex'),
        DEV_ROUTES: 'true',
        OAUTH_DEV_PROVIDER: 'false',
        WEBHOOKS_ALLOW_PRIVATE_URLS: 'false',
      },
    });
    expect(t.ctx.env.isProd).toBe(true);
    expect(t.ctx.env.devRoutes).toBe(false);
    const api = apiClient(t.app);
    const res = await api.get('/api/v1/dev/emails');
    expect(res.statusCode).toBe(404);
    expect(res.body).not.toContain('@');
    expect((await api.delete('/api/v1/dev/emails')).statusCode).toBe(404);
    expect((await api.get('/dev/emails')).statusCode).toBe(404);
    expect((await api.get('/dev/email-templates')).statusCode).toBe(404);
  });
});
