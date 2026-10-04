import { createTranslator, type Translator } from '@nexus/shared/i18n';
import { escapeHtml } from '@nexus/shared/rich-text';
import type { Locale } from '@nexus/shared';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export type EmailTemplate =
  | { template: 'verification'; data: { name: string; url: string } }
  | { template: 'password-reset'; data: { name: string; url: string; minutes: number } }
  | { template: 'magic-link'; data: { name: string; url: string; minutes: number } }
  | {
      template: 'invitation';
      data: {
        inviterName: string;
        orgName: string;
        role: string;
        url: string;
        message?: string | undefined;
      };
    }
  | { template: 'email-change'; data: { name: string; url: string } }
  | { template: 'security-alert'; data: { name: string; message: string; settingsUrl: string } }
  | {
      template: 'mention';
      data: {
        name: string;
        actorName: string;
        target: string;
        excerpt: string;
        url: string;
        settingsUrl: string;
      };
    }
  | { template: 'notification'; data: { name: string; items: DigestItem[]; settingsUrl: string } }
  | {
      template: 'digest';
      data: { name: string; orgName: string; items: DigestItem[]; settingsUrl: string };
    };

export interface DigestItem {
  title: string;
  detail?: string | undefined;
  url: string;
}

export type TemplateName = EmailTemplate['template'];

const BRAND = '#5e6ad2';

function layout(
  t: Translator,
  locale: Locale,
  title: string,
  bodyHtml: string,
  footerExtra = '',
): string {
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2328;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f6f8;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;border:1px solid #e3e5e8;">
<tr><td style="padding:24px 32px 0 32px;">
<span style="display:inline-block;font-weight:700;font-size:18px;letter-spacing:0.08em;color:${BRAND};">◆ NEXUS</span>
</td></tr>
<tr><td style="padding:16px 32px 24px 32px;font-size:15px;line-height:1.6;">
${bodyHtml}
</td></tr>
<tr><td style="padding:16px 32px 24px 32px;border-top:1px solid #eef0f2;font-size:12px;line-height:1.5;color:#59636e;">
${escapeHtml(t('email.footer'))}${footerExtra}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function button(label: string, url: string): string {
  return `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px;">${escapeHtml(label)}</a></p>
<p style="font-size:12px;color:#59636e;word-break:break-all;">${escapeHtml(url)}</p>`;
}

const p = (text: string) => `<p style="margin:0 0 12px 0;">${escapeHtml(text)}</p>`;

function settingsLink(t: Translator, url: string): string {
  return ` <a href="${escapeHtml(url)}" style="color:#59636e;">${escapeHtml(t('email.manageNotifications'))}</a>`;
}

/** Renders a template to subject + accessible HTML + plain-text alternative. */
export function renderEmail(email: EmailTemplate, locale: Locale): RenderedEmail {
  const t = createTranslator(locale);
  switch (email.template) {
    case 'verification': {
      const d = email.data;
      const subject = t('email.verifySubject');
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) +
            p(t('email.verifyBody')) +
            button(t('email.verifyAction'), d.url),
        ),
        text: `${t('email.greeting', { name: d.name })}\n\n${t('email.verifyBody')}\n\n${d.url}\n`,
      };
    }
    case 'password-reset': {
      const d = email.data;
      const subject = t('email.resetSubject');
      const body = t('email.resetBody', { minutes: d.minutes });
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) +
            p(body) +
            button(t('email.resetAction'), d.url) +
            p(t('email.resetIgnore')),
        ),
        text: `${t('email.greeting', { name: d.name })}\n\n${body}\n\n${d.url}\n\n${t('email.resetIgnore')}\n`,
      };
    }
    case 'magic-link': {
      const d = email.data;
      const subject = t('email.magicSubject');
      const body = t('email.magicBody', { minutes: d.minutes });
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) +
            p(body) +
            button(t('email.magicAction'), d.url) +
            p(t('email.resetIgnore')),
        ),
        text: `${t('email.greeting', { name: d.name })}\n\n${body}\n\n${d.url}\n`,
      };
    }
    case 'invitation': {
      const d = email.data;
      const subject = t('email.inviteSubject', { inviter: d.inviterName, org: d.orgName });
      const body = t('email.inviteBody', { inviter: d.inviterName, org: d.orgName, role: d.role });
      const message = d.message
        ? `<blockquote style="margin:12px 0;padding:8px 12px;border-left:3px solid #e3e5e8;color:#3d444d;">${escapeHtml(d.message)}</blockquote>`
        : '';
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(body) + message + button(t('email.inviteAction'), d.url),
        ),
        text: `${body}\n${d.message ? `\n"${d.message}"\n` : ''}\n${d.url}\n`,
      };
    }
    case 'email-change': {
      const d = email.data;
      const subject = t('email.emailChangeSubject');
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) +
            p(t('email.emailChangeBody')) +
            button(t('email.emailChangeAction'), d.url) +
            p(t('email.resetIgnore')),
        ),
        text: `${t('email.greeting', { name: d.name })}\n\n${t('email.emailChangeBody')}\n\n${d.url}\n`,
      };
    }
    case 'security-alert': {
      const d = email.data;
      const subject = t('email.securityAlertSubject');
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) + p(d.message),
          settingsLink(t, d.settingsUrl),
        ),
        text: `${t('email.greeting', { name: d.name })}\n\n${d.message}\n\n${d.settingsUrl}\n`,
      };
    }
    case 'mention': {
      const d = email.data;
      const subject = t('email.mentionSubject', { actor: d.actorName, target: d.target });
      const quote = `<blockquote style="margin:12px 0;padding:8px 12px;border-left:3px solid ${BRAND};color:#3d444d;">${escapeHtml(d.excerpt)}</blockquote>`;
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) +
            p(subject) +
            quote +
            button(t('email.mentionAction'), d.url),
          settingsLink(t, d.settingsUrl),
        ),
        text: `${subject}\n\n"${d.excerpt}"\n\n${d.url}\n`,
      };
    }
    case 'notification':
    case 'digest': {
      const d = email.data;
      const subject =
        email.template === 'digest'
          ? t('email.digestSubject', { count: d.items.length })
          : d.items.length === 1
            ? (d.items[0] as DigestItem).title
            : t('email.digestSubject', { count: d.items.length });
      const list = d.items
        .slice(0, 50)
        .map(
          (i) =>
            `<li style="margin:0 0 12px 0;"><a href="${escapeHtml(i.url)}" style="color:${BRAND};font-weight:600;text-decoration:none;">${escapeHtml(i.title)}</a>${i.detail ? `<br><span style="color:#59636e;">${escapeHtml(i.detail)}</span>` : ''}</li>`,
        )
        .join('');
      const intro = email.template === 'digest' ? p(t('email.digestIntro')) : '';
      return {
        subject,
        html: layout(
          t,
          locale,
          subject,
          p(t('email.greeting', { name: d.name })) +
            intro +
            `<ul style="padding-left:18px;margin:0;">${list}</ul>`,
          settingsLink(t, d.settingsUrl),
        ),
        text: `${t('email.greeting', { name: d.name })}\n\n${d.items.map((i) => `- ${i.title}${i.detail ? ` — ${i.detail}` : ''}\n  ${i.url}`).join('\n')}\n`,
      };
    }
  }
}
