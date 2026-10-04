import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { EMAIL_TEMPLATES, LOCALES, isUuid, type EmailTemplate } from '@nexus/shared';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { escapeHtml, renderEmail, type TemplateData } from '../../email/templates';
import { NotFoundError } from '../../lib/errors';
import { extractLinks } from './routes';

/**
 * Development-only HTML pages for looking at emails in a browser:
 *
 *   /dev/emails              latest outgoing emails (as stored in email_outbox)
 *   /dev/emails/:id          one email: metadata, links, rendered HTML, plain text
 *   /dev/email-templates     every template in every locale, rendered with sample data
 *
 * Registered only when `env.devRoutes` is true (never in production). Email HTML is shown in a
 * sandboxed iframe (no scripts, opaque origin) and every other value is escaped.
 */
const eo = schema.emailOutbox;

/** Email bodies use inline styles and may embed data: images; nothing else is allowed. */
const CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

function page(reply: FastifyReply, title: string, body: string) {
  return reply
    .header('content-type', 'text/html; charset=utf-8')
    .header('content-security-policy', CSP)
    .header('cache-control', 'no-store')
    .send(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:0 auto;padding:16px;max-width:1100px;color:#111;background:#fff}
a{color:#3730a3}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e5e7eb;vertical-align:top}
iframe{width:100%;height:560px;border:1px solid #d1d5db;border-radius:6px;background:#fff}pre{white-space:pre-wrap;background:#f3f4f6;padding:12px;border-radius:6px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(min(100%,480px),1fr))}nav a{margin-right:12px}</style></head>
<body><nav><a href="/dev/emails">Sent emails</a><a href="/dev/email-templates">Templates</a></nav><main><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`,
    );
}

const frame = (html: string, label: string) =>
  `<iframe sandbox title="${escapeHtml(label)}" srcdoc="${escapeHtml(html)}"></iframe>`;

function sampleData(appUrl: string): { [K in EmailTemplate]: TemplateData[K] } {
  const url = (path: string) => `${appUrl.replace(/\/$/, '')}${path}`;
  return {
    verify_email: { name: 'Ada Lovelace', url: url('/verify-email?token=preview') },
    password_reset: {
      name: 'Ada Lovelace',
      url: url('/reset-password?token=preview'),
      expiresMinutes: 60,
    },
    magic_link: { name: 'Ada Lovelace', url: url('/magic-link?token=preview'), expiresMinutes: 15 },
    email_change: {
      name: 'Ada Lovelace',
      url: url('/confirm-email-change?token=preview'),
      newEmail: 'ada@example.com',
    },
    invitation: {
      inviterName: 'Grace Hopper',
      orgName: 'Analytical Engines',
      url: url('/invite?token=preview'),
      role: 'member',
      expiresDays: 7,
    },
    mention: {
      actorName: 'Grace Hopper',
      contextTitle: 'ENG-42 Fix the compiler',
      excerpt: '@Ada could you review the new parser before Friday?',
      url: url('/analytical-engines/issue/ENG-42'),
    },
    digest: {
      name: 'Ada Lovelace',
      orgName: 'Analytical Engines',
      items: [
        {
          title: 'ENG-42 Fix the compiler',
          summary: 'Grace Hopper assigned you',
          url: url('/analytical-engines/issue/ENG-42'),
        },
        {
          title: 'Roadmap Q3',
          summary: 'Charles Babbage mentioned you',
          url: url('/analytical-engines/docs/preview'),
        },
      ],
      url: url('/analytical-engines/inbox'),
    },
    security_alert: {
      name: 'Ada Lovelace',
      event: 'New sign-in',
      when: '2026-01-01 09:00 UTC',
      ip: '203.0.113.7',
    },
  };
}

export async function registerDevPreview(app: FastifyInstance, ctx: AppContext): Promise<void> {
  if (!ctx.env.devRoutes) return;

  app.get('/dev/emails', async (_req, reply) => {
    const rows = await ctx.db
      .select({
        id: eo.id,
        to: eo.toAddress,
        subject: eo.subject,
        template: eo.template,
        locale: eo.locale,
        status: eo.status,
        createdAt: eo.createdAt,
      })
      .from(eo)
      .orderBy(desc(eo.createdAt), desc(eo.id))
      .limit(100);
    const body =
      rows.length === 0
        ? '<p>No emails yet.</p>'
        : `<table><thead><tr><th scope="col">Sent</th><th scope="col">To</th><th scope="col">Subject</th><th scope="col">Template</th><th scope="col">Status</th></tr></thead><tbody>${rows
            .map(
              (r) =>
                `<tr><td>${escapeHtml(r.createdAt.toISOString())}</td><td>${escapeHtml(r.to)}</td><td><a href="/dev/emails/${r.id}">${escapeHtml(r.subject)}</a></td><td>${escapeHtml(`${r.template} (${r.locale})`)}</td><td>${escapeHtml(r.status)}</td></tr>`,
            )
            .join('')}</tbody></table>`;
    return page(reply, 'Sent emails', body);
  });

  app.get<{ Params: { id: string } }>('/dev/emails/:id', async (req, reply) => {
    const id = req.params.id;
    const [row] = isUuid(id) ? await ctx.db.select().from(eo).where(eq(eo.id, id)).limit(1) : [];
    if (!row) throw new NotFoundError('Email');
    const links = extractLinks(row.text);
    const body = `<table><tbody>
<tr><th scope="row">To</th><td>${escapeHtml(row.toAddress)}</td></tr>
<tr><th scope="row">Subject</th><td>${escapeHtml(row.subject)}</td></tr>
<tr><th scope="row">Template</th><td>${escapeHtml(`${row.template} (${row.locale})`)}</td></tr>
<tr><th scope="row">Status</th><td>${escapeHtml(row.status)}</td></tr>
<tr><th scope="row">Links</th><td>${links.map((l) => `<a href="${escapeHtml(l)}" rel="noreferrer">${escapeHtml(l)}</a>`).join('<br>') || '—'}</td></tr>
</tbody></table><h2>HTML</h2>${frame(row.html, `HTML body of ${row.subject}`)}<h2>Plain text</h2><pre>${escapeHtml(row.text)}</pre>`;
    return page(reply, row.subject, body);
  });

  app.get('/dev/email-templates', async (_req, reply) => {
    const samples = sampleData(ctx.env.APP_URL);
    const cards = EMAIL_TEMPLATES.flatMap((template) =>
      LOCALES.map((locale) => {
        const rendered = renderEmail(template, locale, samples[template]);
        return `<section><h2>${escapeHtml(`${template} · ${locale}`)}</h2><p><strong>Subject:</strong> ${escapeHtml(rendered.subject)}</p>${frame(rendered.html, `${template} ${locale}`)}<details><summary>Plain text</summary><pre>${escapeHtml(rendered.text)}</pre></details></section>`;
      }),
    );
    return page(reply, 'Email templates', `<div class="grid">${cards.join('')}</div>`);
  });
}
