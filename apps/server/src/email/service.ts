import { eq } from 'drizzle-orm';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EmailTemplate, Locale } from '@nexus/shared';
import { schema, type Database, type Executor } from '@nexus/db';
import type { AfterCommit } from '../context';
import type { QueueClient } from '../jobs/queues';
import type { Logger } from '../lib/logger';
import { renderEmail, type TemplateData } from './templates';

/**
 * Email provider abstraction. Providers only transmit; rendering, persistence (email_outbox)
 * and retries are handled by EmailService and the email worker.
 */
export interface EmailProvider {
  readonly name: string;
  send(message: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId?: string }>;
}

/** Development provider: the email is already persisted in email_outbox, viewable at /dev/emails. */
export class DevEmailProvider implements EmailProvider {
  readonly name = 'dev';
  async send(): Promise<{ messageId?: string }> {
    return { messageId: `dev-${Date.now()}` };
  }
}

/** Logs recipients and subjects only (bodies contain one-time links). */
export class ConsoleEmailProvider implements EmailProvider {
  readonly name = 'console';
  constructor(private readonly logger: Logger) {}
  async send(message: { to: string; subject: string }): Promise<{ messageId?: string }> {
    this.logger.info({ to: message.to, subject: message.subject }, 'email (console provider)');
    return {};
  }
}

/** SMTP provider (any SMTP relay: SES, Postmark, Mailgun, Mailpit…), configured by SMTP_URL. */
export class SmtpEmailProvider implements EmailProvider {
  readonly name = 'smtp';
  private readonly transport: Transporter;
  constructor(url: string) {
    this.transport = nodemailer.createTransport(url);
  }
  async send(message: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId?: string }> {
    const info = await this.transport.sendMail(message);
    return { messageId: info.messageId };
  }
}

export interface QueueEmailInput<K extends EmailTemplate> {
  to: string;
  template: K;
  locale: Locale;
  data: TemplateData[K];
  organizationId?: string | null;
  userId?: string | null;
}

export class EmailService {
  constructor(
    private readonly db: Database,
    private readonly queues: QueueClient,
    private readonly provider: EmailProvider,
    private readonly from: string,
    private readonly logger: Logger,
  ) {}

  get providerName(): string {
    return this.provider.name;
  }

  /**
   * Render and persist an email inside the caller's transaction, then enqueue delivery after
   * commit. If the enqueue fails (Redis down), the maintenance "sweep-emails" task re-enqueues
   * pending rows, so the email is never lost.
   */
  async queue<K extends EmailTemplate>(
    tx: Executor,
    hooks: AfterCommit | null,
    input: QueueEmailInput<K>,
  ): Promise<string> {
    const rendered = renderEmail(input.template, input.locale, input.data);
    const [row] = await tx
      .insert(schema.emailOutbox)
      .values({
        toAddress: input.to,
        template: input.template,
        locale: input.locale,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        organizationId: input.organizationId ?? null,
        userId: input.userId ?? null,
        provider: this.provider.name,
      })
      .returning({ id: schema.emailOutbox.id });
    const id = row!.id;
    const enqueue = () =>
      this.queues.enqueue('email:send', { emailId: id }, { jobId: `email-${id}` });
    if (hooks) hooks.afterCommit(enqueue);
    else
      await enqueue().catch((err) =>
        this.logger.warn({ err }, 'email enqueue failed; sweeper will retry'),
      );
    return id;
  }

  /** Deliver one persisted email (called by the worker). Idempotent: sent rows are skipped. */
  async deliver(emailId: string): Promise<'sent' | 'skipped'> {
    const [email] = await this.db
      .select()
      .from(schema.emailOutbox)
      .where(eq(schema.emailOutbox.id, emailId))
      .limit(1);
    if (!email || email.status === 'sent') return 'skipped';
    try {
      const result = await this.provider.send({
        from: this.from,
        to: email.toAddress,
        subject: email.subject,
        html: email.html,
        text: email.text,
      });
      await this.db
        .update(schema.emailOutbox)
        .set({
          status: 'sent',
          sentAt: new Date(),
          providerMessageId: result.messageId ?? null,
          attempts: email.attempts + 1,
        })
        .where(eq(schema.emailOutbox.id, emailId));
      return 'sent';
    } catch (err) {
      await this.db
        .update(schema.emailOutbox)
        .set({
          attempts: email.attempts + 1,
          lastError: String((err as Error).message).slice(0, 1000),
        })
        .where(eq(schema.emailOutbox.id, emailId));
      throw err;
    }
  }
}
