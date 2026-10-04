import { schema, type Executor } from '@nexus/db';
import { redact } from '../lib/redact';
import type { EventActor } from './outbox';

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
}

/**
 * Audit action catalogue. Security-sensitive operations must be recorded with one of these.
 * (Kept as a union so a typo is a compile error and docs can enumerate them.)
 */
export type AuditAction =
  | 'auth.registered'
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.logout'
  | 'auth.logout_all'
  | 'auth.session_revoked'
  | 'auth.refresh_reuse_detected'
  | 'auth.password_changed'
  | 'auth.password_reset_requested'
  | 'auth.password_reset'
  | 'auth.email_verified'
  | 'auth.email_change_requested'
  | 'auth.email_changed'
  | 'auth.magic_link_requested'
  | 'auth.magic_link_login'
  | 'auth.oauth_login'
  | 'auth.unverified_account_claimed'
  | 'org.created'
  | 'org.updated'
  | 'org.deleted'
  | 'org.ownership_transferred'
  | 'member.role_changed'
  | 'member.removed'
  | 'member.left'
  | 'member.joined'
  | 'invitation.created'
  | 'invitation.resent'
  | 'invitation.revoked'
  | 'invitation.accepted'
  | 'team.visibility_changed'
  | 'team.member_added'
  | 'team.member_removed'
  | 'team.archived'
  | 'team.unarchived'
  | 'team.lead_changed'
  | 'api_key.created'
  | 'api_key.revoked'
  | 'webhook.created'
  | 'webhook.updated'
  | 'webhook.deleted'
  | 'webhook.secret_rotated'
  | 'integration.created'
  | 'integration.updated'
  | 'integration.deleted'
  | 'automation.created'
  | 'automation.updated'
  | 'automation.deleted'
  | 'automation.enabled'
  | 'automation.disabled'
  | 'automation.auto_disabled'
  | 'project.deleted'
  | 'issue.deleted'
  | 'channel.archived'
  | 'channel.unarchived'
  | 'channel.member_added'
  | 'channel.member_removed'
  | 'channel.member_role_changed'
  | 'message.moderated'
  | 'document.deleted'
  | 'comment.deleted'
  | 'space.visibility_changed'
  | 'space.member_added'
  | 'space.member_removed'
  | 'space.archived';

export interface AuditInput {
  organizationId: string | null;
  actor: EventActor;
  action: AuditAction;
  targetType?: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  request?: RequestMeta | null;
}

export async function recordAudit(executor: Executor, input: AuditInput): Promise<void> {
  await executor.insert(schema.auditLogs).values({
    organizationId: input.organizationId,
    actorType: input.actor.type,
    actorUserId:
      input.actor.type === 'user' || input.actor.type === 'api_key' ? input.actor.id : null,
    action: input.action,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    metadata: redact(input.metadata ?? {}),
    ipAddress: input.request?.ip ?? null,
    userAgent: input.request?.userAgent?.slice(0, 512) ?? null,
    requestId: input.request?.requestId ?? null,
  });
}
