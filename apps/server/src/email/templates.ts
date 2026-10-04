import type { EmailTemplate, Locale } from '@nexus/shared';

/**
 * Transactional email templates (English + Turkish). Every interpolated value is HTML-escaped;
 * links are built by the server from APP_URL, never from user input.
 */
export interface TemplateData {
  verify_email: { name: string; url: string };
  password_reset: { name: string; url: string; expiresMinutes: number };
  magic_link: { name: string; url: string; expiresMinutes: number };
  email_change: { name: string; url: string; newEmail: string };
  invitation: {
    inviterName: string;
    orgName: string;
    url: string;
    role: string;
    expiresDays: number;
  };
  mention: {
    actorName: string;
    contextTitle: string;
    excerpt: string;
    url: string;
    /** 'assignment' renders "X assigned you …" (instant notification emails); default 'mention'. */
    kind?: 'mention' | 'assignment';
  };
  digest: {
    name: string;
    orgName: string;
    items: Array<{ title: string; summary: string; url: string }>;
    url: string;
  };
  security_alert: { name: string; event: string; when: string; ip: string | null };
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const t = {
  en: {
    footer: 'You received this email because of activity on your NEXUS account.',
    ignore: "If you didn't request this, you can safely ignore this email.",
    verify_subject: 'Verify your email address',
    verify_body: (n: string) =>
      `Hi ${n}, confirm your email address to finish setting up your NEXUS account.`,
    verify_cta: 'Verify email',
    reset_subject: 'Reset your password',
    reset_body: (n: string, m: number) =>
      `Hi ${n}, use the link below to choose a new password. It expires in ${m} minutes.`,
    reset_cta: 'Reset password',
    magic_subject: 'Your sign-in link',
    magic_body: (n: string, m: number) =>
      `Hi ${n}, use this link to sign in. It expires in ${m} minutes and works once.`,
    magic_cta: 'Sign in to NEXUS',
    change_subject: 'Confirm your new email address',
    change_body: (n: string, e: string) =>
      `Hi ${n}, confirm that you want to use ${e} for your NEXUS account.`,
    change_cta: 'Confirm email change',
    invite_subject: (o: string) => `You're invited to join ${o} on NEXUS`,
    invite_body: (i: string, o: string, r: string, d: number) =>
      `${i} invited you to join ${o} as ${r}. The invitation expires in ${d} days.`,
    invite_cta: 'Accept invitation',
    mention_subject: (a: string, c: string) => `${a} mentioned you in ${c}`,
    assign_subject: (a: string, c: string) => `${a} assigned you to ${c}`,
    mention_cta: 'Open in NEXUS',
    digest_subject: (o: string) => `Your daily summary for ${o}`,
    digest_body: (n: string) => `Hi ${n}, here is what happened while you were away:`,
    digest_cta: 'Open inbox',
    alert_subject: 'Security alert for your NEXUS account',
    alert_body: (n: string, e: string, w: string, ip: string) =>
      `Hi ${n}, the following happened on your account: ${e} (${w}${ip ? `, from ${ip}` : ''}). If this wasn't you, reset your password immediately.`,
  },
  tr: {
    footer: 'Bu e-postayı NEXUS hesabınızdaki etkinlik nedeniyle aldınız.',
    ignore: 'Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.',
    verify_subject: 'E-posta adresinizi doğrulayın',
    verify_body: (n: string) =>
      `Merhaba ${n}, NEXUS hesabınızın kurulumunu tamamlamak için e-posta adresinizi doğrulayın.`,
    verify_cta: 'E-postayı doğrula',
    reset_subject: 'Şifrenizi sıfırlayın',
    reset_body: (n: string, m: number) =>
      `Merhaba ${n}, yeni bir şifre belirlemek için aşağıdaki bağlantıyı kullanın. Bağlantı ${m} dakika içinde geçersiz olur.`,
    reset_cta: 'Şifreyi sıfırla',
    magic_subject: 'Giriş bağlantınız',
    magic_body: (n: string, m: number) =>
      `Merhaba ${n}, giriş yapmak için bu bağlantıyı kullanın. ${m} dakika geçerlidir ve yalnızca bir kez çalışır.`,
    magic_cta: "NEXUS'a giriş yap",
    change_subject: 'Yeni e-posta adresinizi onaylayın',
    change_body: (n: string, e: string) =>
      `Merhaba ${n}, NEXUS hesabınız için ${e} adresini kullanmak istediğinizi onaylayın.`,
    change_cta: 'E-posta değişikliğini onayla',
    invite_subject: (o: string) => `NEXUS'ta ${o} organizasyonuna davet edildiniz`,
    invite_body: (i: string, o: string, r: string, d: number) =>
      `${i}, sizi ${o} organizasyonuna ${r} rolüyle davet etti. Davet ${d} gün içinde sona erer.`,
    invite_cta: 'Daveti kabul et',
    mention_subject: (a: string, c: string) => `${a} sizden ${c} içinde bahsetti`,
    assign_subject: (a: string, c: string) => `${a} sizi ${c} görevine atadı`,
    mention_cta: "NEXUS'ta aç",
    digest_subject: (o: string) => `${o} için günlük özetiniz`,
    digest_body: (n: string) => `Merhaba ${n}, siz yokken olanlar:`,
    digest_cta: 'Gelen kutusunu aç',
    alert_subject: 'NEXUS hesabınız için güvenlik uyarısı',
    alert_body: (n: string, e: string, w: string, ip: string) =>
      `Merhaba ${n}, hesabınızda şu işlem gerçekleşti: ${e} (${w}${ip ? `, ${ip} adresinden` : ''}). Bu siz değilseniz şifrenizi hemen sıfırlayın.`,
  },
} as const;

function layout(
  locale: Locale,
  title: string,
  bodyHtml: string,
  cta?: { label: string; url: string },
): string {
  const s = t[locale];
  const button = cta
    ? `<p style="margin:28px 0"><a href="${escapeHtml(cta.url)}" style="background:#5b5bd6;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(cta.label)}</a></p><p style="color:#6b7280;font-size:12px;word-break:break-all">${escapeHtml(cta.url)}</p>`
    : '';
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#f4f4f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td><div style="font-weight:800;letter-spacing:0.12em;color:#5b5bd6;margin-bottom:24px">NEXUS</div>
<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(title)}</h1>${bodyHtml}${button}
<hr style="border:none;border-top:1px solid #e5e7eb;margin:28px 0"><p style="color:#6b7280;font-size:12px">${escapeHtml(s.footer)}</p></td></tr>
</table></td></tr></table></body></html>`;
}

const p = (text: string) => `<p style="line-height:1.6;margin:0 0 12px">${escapeHtml(text)}</p>`;

export function renderEmail<K extends EmailTemplate>(
  template: K,
  locale: Locale,
  data: TemplateData[K],
): RenderedEmail {
  const s = t[locale] ?? t.en;
  switch (template) {
    case 'verify_email': {
      const d = data as TemplateData['verify_email'];
      return build(locale, s.verify_subject, [s.verify_body(d.name), s.ignore], {
        label: s.verify_cta,
        url: d.url,
      });
    }
    case 'password_reset': {
      const d = data as TemplateData['password_reset'];
      return build(locale, s.reset_subject, [s.reset_body(d.name, d.expiresMinutes), s.ignore], {
        label: s.reset_cta,
        url: d.url,
      });
    }
    case 'magic_link': {
      const d = data as TemplateData['magic_link'];
      return build(locale, s.magic_subject, [s.magic_body(d.name, d.expiresMinutes), s.ignore], {
        label: s.magic_cta,
        url: d.url,
      });
    }
    case 'email_change': {
      const d = data as TemplateData['email_change'];
      return build(locale, s.change_subject, [s.change_body(d.name, d.newEmail), s.ignore], {
        label: s.change_cta,
        url: d.url,
      });
    }
    case 'invitation': {
      const d = data as TemplateData['invitation'];
      return build(
        locale,
        s.invite_subject(d.orgName),
        [s.invite_body(d.inviterName, d.orgName, d.role, d.expiresDays)],
        {
          label: s.invite_cta,
          url: d.url,
        },
      );
    }
    case 'mention': {
      const d = data as TemplateData['mention'];
      const subject =
        d.kind === 'assignment'
          ? s.assign_subject(d.actorName, d.contextTitle)
          : s.mention_subject(d.actorName, d.contextTitle);
      return build(locale, subject, [d.excerpt], {
        label: s.mention_cta,
        url: d.url,
      });
    }
    case 'digest': {
      const d = data as TemplateData['digest'];
      const subject = s.digest_subject(d.orgName);
      const items = d.items
        .map(
          (i) =>
            `<li style="margin:0 0 10px"><a href="${escapeHtml(i.url)}" style="color:#5b5bd6;font-weight:600">${escapeHtml(i.title)}</a><br><span style="color:#4b5563">${escapeHtml(i.summary)}</span></li>`,
        )
        .join('');
      const html = layout(
        locale,
        subject,
        `${p(s.digest_body(d.name))}<ul style="padding-left:18px">${items}</ul>`,
        { label: s.digest_cta, url: d.url },
      );
      const text = [
        s.digest_body(d.name),
        ...d.items.map((i) => `- ${i.title}: ${i.summary} (${i.url})`),
        '',
        `${s.digest_cta}: ${d.url}`,
      ].join('\n');
      return { subject, html, text };
    }
    case 'security_alert': {
      const d = data as TemplateData['security_alert'];
      return build(locale, s.alert_subject, [s.alert_body(d.name, d.event, d.when, d.ip ?? '')]);
    }
    default:
      throw new Error(`Unknown email template: ${String(template)}`);
  }
}

function build(
  locale: Locale,
  subject: string,
  paragraphs: string[],
  cta?: { label: string; url: string },
): RenderedEmail {
  const html = layout(locale, subject, paragraphs.map(p).join(''), cta);
  const text = [...paragraphs, ...(cta ? ['', `${cta.label}: ${cta.url}`] : [])].join('\n\n');
  return { subject, html, text };
}
