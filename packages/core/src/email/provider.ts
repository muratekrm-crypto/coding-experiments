import type { Db } from '@nexus/db';
import type { Locale } from '@nexus/shared';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Logger } from '../logger.js';
import type { Metrics } from '../observability.js';
import { renderEmail, type EmailTemplate } from './templates.js';

/*
 * Email delivery abstraction. NEXUS never needs real credentials to run:
 *  - `dev`  stores full messages in email_messages; previews at /dev/emails;
 *  - `smtp` sends via any SMTP server (Mailpit in docker-compose, SES/Postmark in prod);
 *  - `log`  only logs recipient + subject.
 * Non-dev providers record metadata only, so tokens in links are never stored at rest.
 */

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  locale: Locale;
  userId?: string | null;
  orgId?: string | null;
}

export interface EmailTransport {
  readonly name: string;
  /** Whether bodies may be persisted for previews (dev only). */
  readonly storesBodies: boolean;
  deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }>;
}

export class DevTransport implements EmailTransport {
  readonly name = 'dev';
  readonly storesBodies = true;
  constructor(private readonly logger?: Logger) {}
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    this.logger?.info(
      { to: email.to, subject: email.subject, template: email.template },
      'dev email captured (see /dev/emails)',
    );
    return {};
  }
}

export class LogTransport implements EmailTransport {
  readonly name = 'log';
  readonly storesBodies = false;
  constructor(private readonly logger: Logger) {}
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    this.logger.info(
      { to: email.to, subject: email.subject, template: email.template },
      'email (log transport)',
    );
    return {};
  }
}

export class SmtpTransport implements EmailTransport {
  readonly name = 'smtp';
  readonly storesBodies = false;
  private readonly transporter: Transporter;
  constructor(
    smtpUrl: string,
    private readonly from: string,
  ) {
    this.transporter = nodemailer.createTransport(smtpUrl);
  }
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    const info = await this.transporter.sendMail({
      from: this.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });
    return { providerMessageId: String(info.messageId ?? '') };
  }
}

/** Collects emails in memory (tests). */
export class MemoryTransport implements EmailTransport {
  readonly name = 'memory';
  readonly storesBodies = true;
  readonly sent: OutgoingEmail[] = [];
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    this.sent.push(email);
    return {};
  }
  /** Extracts the first app link from the latest email to `to` (tests follow emailed links). */
  lastLinkTo(to: string): string | null {
    const mail = [...this.sent].reverse().find((m) => m.to === to);
    const m = mail ? /https?:\/\/[^\s"<>]+/.exec(mail.text) : null;
    return m ? m[0] : null;
  }
}

export class EmailService {
  constructor(
    private readonly db: Db,
    private readonly transport: EmailTransport,
    private readonly logger: Logger,
    private readonly metrics?: Metrics,
  ) {}

  get transportName(): string {
    return this.transport.name;
  }

  async send(
    input: {
      to: string;
      locale: Locale;
      userId?: string | null;
      orgId?: string | null;
    } & EmailTemplate,
  ): Promise<void> {
    const rendered = renderEmail(input as EmailTemplate, input.locale);
    const email: OutgoingEmail = {
      to: input.to,
      ...rendered,
      template: input.template,
      locale: input.locale,
      userId: input.userId ?? null,
      orgId: input.orgId ?? null,
    };
    const record = await this.db.emailMessage.create({
      data: {
        to: email.to,
        subject: email.subject,
        template: email.template,
        locale: email.locale,
        html: this.transport.storesBodies ? email.html : null,
        text: this.transport.storesBodies ? email.text : null,
        userId: email.userId ?? null,
        organizationId: email.orgId ?? null,
        provider: this.transport.name,
      },
      select: { id: true },
    });
    try {
      const result = await this.transport.deliver(email);
      await this.db.emailMessage.update({
        where: { id: record.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          providerMessageId: result.providerMessageId ?? null,
        },
      });
      this.metrics?.increment('emails_sent_total', { template: email.template, outcome: 'sent' });
    } catch (err) {
      await this.db.emailMessage.update({
        where: { id: record.id },
        data: { status: 'FAILED', error: String((err as Error).message ?? err).slice(0, 1000) },
      });
      this.metrics?.increment('emails_sent_total', { template: email.template, outcome: 'failed' });
      this.logger.error({ err, template: email.template }, 'email delivery failed');
      throw err;
    }
  }
}

export function createEmailTransport(
  config: { provider: 'dev' | 'smtp' | 'log'; smtpUrl?: string | undefined; from: string },
  logger: Logger,
): EmailTransport {
  switch (config.provider) {
    case 'smtp':
      if (!config.smtpUrl) throw new Error('SMTP_URL is required for the smtp email provider');
      return new SmtpTransport(config.smtpUrl, config.from);
    case 'log':
      return new LogTransport(logger);
    case 'dev':
      return new DevTransport(logger);
  }
}
