import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import {
  findIssueIdentifiers,
  isUuid,
  richTextSchema,
  textToDoc,
  type IntegrationProvider,
} from '@nexus/shared';
import { integrationsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import type { EventActor } from '../../events/outbox';
import { allowed, loadTeam } from '../../authz/resources';
import { safeEqual, sha256Hex } from '../../lib/crypto';
import {
  AppError,
  AuthenticationError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../lib/errors';
import { redactString } from '../../lib/redact';
import type { OrgContext } from '../../http/route';
import { completeIssue, createIssue, findIssuesByIdentifiers, issueSnapshot } from './issues';
import type { IntegrationRow } from './service';

/** Length of the varchar(255) columns external values are stored in (titles, delivery ids, keys). */
const VARCHAR_MAX = 255;

const { githubConfigSchema, emailConfigSchema, githubPullRequestEvent, githubPushEvent } =
  integrationsContract;
type GithubConfig = integrationsContract.GithubConfig;
type InboundEmail = integrationsContract.InboundEmail;

const ev = schema.integrationEvents;

/**
 * Inbound integration endpoints (no user session). The integration id in the URL selects the
 * organization; the request is authenticated by a per-integration credential (GitHub: HMAC
 * signature of the raw body; email: bearer token), compared in constant time. Unknown,
 * disabled or wrong-provider integrations are indistinguishable (404).
 */
async function loadInboundIntegration(
  db: Executor,
  integrationId: string,
  provider: IntegrationProvider,
): Promise<IntegrationRow> {
  if (!isUuid(integrationId)) throw new NotFoundError('Integration');
  const [row] = await db
    .select({ integration: schema.integrations })
    .from(schema.integrations)
    .innerJoin(
      schema.organizations,
      eq(schema.organizations.id, schema.integrations.organizationId),
    )
    .where(
      and(
        eq(schema.integrations.id, integrationId),
        eq(schema.integrations.provider, provider),
        eq(schema.integrations.enabled, true),
        isNull(schema.organizations.deletedAt),
      ),
    )
    .limit(1);
  if (!row) throw new NotFoundError('Integration');
  return row.integration;
}

async function recordIntegrationError(
  ctx: AppContext,
  integrationId: string,
  message: string | null,
): Promise<void> {
  await ctx.db
    .update(schema.integrations)
    .set({ lastError: message === null ? null : redactString(message).slice(0, 1000) })
    .where(eq(schema.integrations.id, integrationId))
    .catch((err: unknown) => ctx.logger.warn({ err }, 'could not record integration error'));
}

function httpUrlOrNull(value: string): string | null {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

const firstLine = (message: string, max = 200) => (message.split('\n')[0] ?? '').slice(0, max);

// ------------------------------------------------------------------------------- GitHub

/** Verify `X-Hub-Signature-256: sha256=<hex HMAC-SHA256(secret, rawBody)>` in constant time. */
export function verifyGithubSignature(
  secret: string,
  header: string | null | undefined,
  rawBody: string,
): boolean {
  if (typeof header !== 'string') return false;
  const m = /^sha256=([0-9a-f]{64})$/i.exec(header.trim());
  if (!m) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const got = Buffer.from(m[1]!, 'hex');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

type GithubPlan =
  | { kind: 'ignored'; type: string; summary: Record<string, unknown> }
  | {
      kind: 'pull_request';
      type: string;
      summary: Record<string, unknown>;
      merged: boolean;
      pullRequest: { number: number; title: string; url: string | null; repository: string };
      identifiers: string[];
    }
  | {
      kind: 'push';
      type: string;
      summary: Record<string, unknown>;
      repository: string;
      branch: string;
      branchIdentifiers: string[];
      commits: Array<{ sha: string; message: string; url: string | null; identifiers: string[] }>;
    };

/** Decide what a GitHub delivery means for us (pure: no I/O). */
export function planGithubEvent(
  event: string,
  body: Record<string, unknown>,
  config: GithubConfig,
): GithubPlan {
  const repoAllowed = (fullName: string) =>
    config.repositories.length === 0 ||
    config.repositories.some((r) => r.toLowerCase() === fullName.toLowerCase());

  if (event === 'pull_request') {
    const parsed = githubPullRequestEvent.safeParse(body);
    if (!parsed.success) return { kind: 'ignored', type: 'pull_request.invalid', summary: {} };
    const { action, pull_request: pr, repository } = parsed.data;
    const merged = action === 'closed' && pr.merged === true;
    const summary = {
      action,
      repository: repository.full_name,
      number: pr.number,
      title: pr.title.slice(0, VARCHAR_MAX),
      merged,
    };
    const type = `pull_request.${action}`.slice(0, 64);
    if (!repoAllowed(repository.full_name)) return { kind: 'ignored', type, summary };
    if (!(action === 'opened' || action === 'reopened' || merged))
      return { kind: 'ignored', type, summary };
    return {
      kind: 'pull_request',
      type: merged ? 'pull_request.merged' : type,
      summary,
      merged,
      pullRequest: {
        number: pr.number,
        title: pr.title.slice(0, VARCHAR_MAX),
        url: httpUrlOrNull(pr.html_url),
        repository: repository.full_name,
      },
      identifiers: [
        ...new Set([...findIssueIdentifiers(pr.title), ...findIssueIdentifiers(pr.head.ref)]),
      ],
    };
  }

  if (event === 'push') {
    const parsed = githubPushEvent.safeParse(body);
    if (!parsed.success) return { kind: 'ignored', type: 'push.invalid', summary: {} };
    const { ref, repository, commits } = parsed.data;
    const branch = ref.replace(/^refs\/heads\//, '');
    const summary = {
      repository: repository.full_name,
      ref,
      commitCount: commits.length,
      commits: commits.slice(0, 20).map((c) => ({ id: c.id, message: firstLine(c.message) })),
    };
    if (!repoAllowed(repository.full_name) || commits.length === 0)
      return { kind: 'ignored', type: 'push', summary };
    return {
      kind: 'push',
      type: 'push',
      summary,
      repository: repository.full_name,
      branch,
      branchIdentifiers: findIssueIdentifiers(branch),
      commits: commits.map((c) => ({
        sha: c.id,
        message: firstLine(c.message),
        url: httpUrlOrNull(c.url),
        identifiers: findIssueIdentifiers(c.message),
      })),
    };
  }

  return { kind: 'ignored', type: event.slice(0, 64), summary: {} };
}

async function applyGithubPlan(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  integration: IntegrationRow,
  config: GithubConfig,
  plan: Exclude<GithubPlan, { kind: 'ignored' }>,
): Promise<string[]> {
  const orgId = integration.organizationId;
  const actor: EventActor = { type: 'integration', id: integration.id };
  if (plan.kind === 'pull_request') {
    const issues = await findIssuesByIdentifiers(tx, orgId, plan.identifiers, config.teamIds);
    for (const issue of issues) {
      await recordActivity(tx, {
        organizationId: orgId,
        actor,
        entityType: 'issue',
        entityId: issue.id,
        action: plan.merged ? 'github.pr_merged' : 'github.pr_opened',
        changes: { pullRequest: { from: null, to: plan.pullRequest } },
        teamId: issue.teamId,
        projectId: issue.projectId,
      });
      if (plan.merged && config.moveOnMerge)
        await completeIssue(ctx, tx, hooks, { orgId, issueId: issue.id, actor });
    }
    return issues.map((i) => i.identifier);
  }

  const all = new Set([...plan.branchIdentifiers, ...plan.commits.flatMap((c) => c.identifiers)]);
  const issues = await findIssuesByIdentifiers(tx, orgId, [...all], config.teamIds);
  for (const issue of issues) {
    const viaBranch = plan.branchIdentifiers.includes(issue.identifier);
    const commits = plan.commits
      .filter((c) => viaBranch || c.identifiers.includes(issue.identifier))
      .slice(0, 10)
      .map((c) => ({ sha: c.sha.slice(0, 12), message: c.message, url: c.url }));
    await recordActivity(tx, {
      organizationId: orgId,
      actor,
      entityType: 'issue',
      entityId: issue.id,
      action: 'github.commits_pushed',
      changes: {
        commits: { from: null, to: { repository: plan.repository, branch: plan.branch, commits } },
      },
      teamId: issue.teamId,
      projectId: issue.projectId,
    });
  }
  return issues.map((i) => i.identifier);
}

export async function handleGithubWebhook(
  ctx: AppContext,
  input: {
    integrationId: string;
    rawBody: string | undefined;
    body: Record<string, unknown>;
    signature: string | undefined;
    event: string | undefined;
    deliveryId: string | undefined;
  },
): Promise<{ received: true; duplicate: boolean; linked: string[] }> {
  const integration = await loadInboundIntegration(ctx.db, input.integrationId, 'github');
  let secret: string | null = null;
  try {
    if (integration.secretEncrypted)
      secret = ctx.secretBox.decrypt(integration.secretEncrypted, integration.id);
  } catch {
    secret = null;
  }
  // Authenticate before looking at anything else in the request.
  if (
    secret === null ||
    input.rawBody === undefined ||
    !verifyGithubSignature(secret, input.signature, input.rawBody)
  )
    throw new AuthenticationError('Invalid webhook signature');
  if (!input.event || !/^[a-z_]{1,64}$/.test(input.event))
    throw new ValidationError('Missing or invalid X-GitHub-Event header', [
      { path: 'headers.x-github-event', message: 'Required' },
    ]);
  if (!input.deliveryId || input.deliveryId.length > VARCHAR_MAX)
    throw new ValidationError('Missing or invalid X-GitHub-Delivery header', [
      { path: 'headers.x-github-delivery', message: 'Required' },
    ]);
  const parsedConfig = githubConfigSchema.strip().safeParse(integration.config);
  const config = parsedConfig.success ? parsedConfig.data : githubConfigSchema.parse({});
  const plan = planGithubEvent(input.event, input.body, config);
  const deliveryId = input.deliveryId;

  try {
    const result = await inTransaction(ctx, async (tx, hooks) => {
      // Deduplicate by GitHub's delivery id; the row commits only together with its effects,
      // so a failed processing attempt can be redelivered.
      const [recorded] = await tx
        .insert(ev)
        .values({
          organizationId: integration.organizationId,
          integrationId: integration.id,
          externalId: deliveryId,
          type: plan.type,
          payload: plan.summary,
          processedAt: plan.kind === 'ignored' ? ctx.clock.now() : null,
        })
        .onConflictDoNothing({ target: [ev.integrationId, ev.externalId] })
        .returning({ id: ev.id });
      if (!recorded) return { duplicate: true, linked: [] as string[] };
      if (plan.kind === 'ignored') return { duplicate: false, linked: [] as string[] };
      const linked = await applyGithubPlan(ctx, tx, hooks, integration, config, plan);
      await tx.update(ev).set({ processedAt: ctx.clock.now() }).where(eq(ev.id, recorded.id));
      return { duplicate: false, linked };
    });
    if (integration.lastError) await recordIntegrationError(ctx, integration.id, null);
    return { received: true, ...result };
  } catch (err) {
    await recordIntegrationError(
      ctx,
      integration.id,
      `Processing GitHub delivery ${deliveryId.slice(0, 64)} failed`,
    );
    throw err;
  }
}

// -------------------------------------------------------------------------------- email

/** Single-line issue title from an email subject. */
export function titleFromSubject(subject: string): string {
  const cleaned = subject
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F‪-‮⁦-⁩]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length === 0 ? '(no subject)' : cleaned.slice(0, VARCHAR_MAX).trim();
}

function bearerToken(header: string | undefined): string | null {
  if (typeof header !== 'string') return null;
  return /^Bearer\s+(\S{16,512})$/i.exec(header.trim())?.[1] ?? null;
}

/**
 * Turn an inbound email (as delivered by an email provider's webhook) into an issue in the
 * configured team. The sender must be a member allowed to create issues there; the issue is
 * created on their behalf (creator = sender, actor = this integration).
 */
export async function handleInboundEmail(
  ctx: AppContext,
  input: { integrationId: string; authorization: string | undefined; email: InboundEmail },
): Promise<{ issueId: string; identifier: string; duplicate: boolean }> {
  const integration = await loadInboundIntegration(ctx.db, input.integrationId, 'email');
  const token = bearerToken(input.authorization);
  const storedHash = (integration.config as { inboundTokenHash?: unknown }).inboundTokenHash;
  if (token === null || typeof storedHash !== 'string' || !safeEqual(sha256Hex(token), storedHash))
    throw new AuthenticationError('Invalid integration token');
  const config = emailConfigSchema.strip().safeParse(integration.config);
  if (!config.success) throw new AppError('unprocessable', 'The integration is misconfigured');
  const orgId = integration.organizationId;

  const [org] = await ctx.db
    .select({
      id: schema.organizations.id,
      slug: schema.organizations.slug,
      name: schema.organizations.name,
    })
    .from(schema.organizations)
    .where(and(eq(schema.organizations.id, orgId), isNull(schema.organizations.deletedAt)))
    .limit(1);
  if (!org) throw new NotFoundError('Integration');
  const [sender] = await ctx.db
    .select({ id: schema.users.id, role: schema.memberships.role })
    .from(schema.users)
    .innerJoin(
      schema.memberships,
      and(
        eq(schema.memberships.userId, schema.users.id),
        eq(schema.memberships.organizationId, orgId),
      ),
    )
    .where(and(eq(schema.users.email, input.email.from), isNull(schema.users.deletedAt)))
    .limit(1);
  if (!sender) throw new ForbiddenError('The sender is not a member of this organization');
  // Authorization context of the sender: the issue is created with their permissions.
  const senderOrg: OrgContext = {
    id: org.id,
    slug: org.slug,
    name: org.name,
    role: sender.role,
    subject: { userId: sender.id, role: sender.role },
  };
  const messageKey = input.email.messageId
    ? `email:${input.email.messageId}`.slice(0, VARCHAR_MAX)
    : null;

  return inTransaction(ctx, async (tx, hooks) => {
    let recordedId: string | null = null;
    if (messageKey) {
      const [recorded] = await tx
        .insert(ev)
        .values({
          organizationId: orgId,
          integrationId: integration.id,
          externalId: messageKey,
          type: 'email.received',
          payload: { from: input.email.from },
        })
        .onConflictDoNothing({ target: [ev.integrationId, ev.externalId] })
        .returning({ id: ev.id });
      if (!recorded) {
        const [existing] = await tx
          .select({ payload: ev.payload })
          .from(ev)
          .where(and(eq(ev.integrationId, integration.id), eq(ev.externalId, messageKey)))
          .limit(1);
        const issueId = existing?.payload.issueId;
        if (typeof issueId === 'string') {
          const snapshot = await issueSnapshot(tx, orgId, issueId).catch(() => null);
          if (snapshot) return { issueId, identifier: snapshot.identifier, duplicate: true };
        }
        throw new AppError('conflict', 'This message was already received');
      }
      recordedId = recorded.id;
    }

    const team = await loadTeam(tx, senderOrg, config.data.teamId).catch(() => {
      throw new AppError('unprocessable', 'The team configured for this integration is gone');
    });
    if (
      !allowed(senderOrg, 'create', {
        kind: 'issue',
        team: team.ctx,
        isCreator: true,
        isAssignee: false,
      })
    )
      throw new ForbiddenError('The sender is not allowed to create issues in this team');

    const text = input.email.text.trim();
    const description = text.length > 0 ? richTextSchema.safeParse(textToDoc(text)) : null;
    const snapshot = await createIssue(ctx, tx, hooks, {
      orgId,
      teamId: team.team.id,
      title: titleFromSubject(input.email.subject),
      description: description?.success ? description.data : null,
      descriptionText: text,
      creatorId: sender.id,
      actor: { type: 'integration', id: integration.id },
    });
    if (recordedId)
      await tx
        .update(ev)
        .set({
          payload: { from: input.email.from, issueId: snapshot.id },
          processedAt: ctx.clock.now(),
        })
        .where(eq(ev.id, recordedId));
    return { issueId: snapshot.id, identifier: snapshot.identifier, duplicate: false };
  });
}
