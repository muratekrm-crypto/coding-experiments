import { compareDateOnly, isUuid, isValidDateOnly } from '@nexus/shared';
import { endOfDayExclusiveInTimeZone, startOfDayInTimeZone } from './zoned-time';

/**
 * Audit-log filters: URL state (shareable links) ↔ API query parameters. Dates are calendar
 * dates in the viewer's time zone; the API takes instants (`from` inclusive, `to` exclusive).
 */
export interface AuditFilters {
  /** An action prefix ("member.") or an exact action ("api_key.created"); '' = any. */
  action: string;
  actorId: string;
  /** YYYY-MM-DD, inclusive. */
  from: string;
  /** YYYY-MM-DD, inclusive (sent as the start of the next day, exclusive). */
  to: string;
}

export const EMPTY_AUDIT_FILTERS: AuditFilters = { action: '', actorId: '', from: '', to: '' };

/** Known audit actions (mirror of the server's `AuditAction` catalogue), grouped by prefix. */
export const AUDIT_ACTIONS = [
  'auth.registered',
  'auth.login',
  'auth.login_failed',
  'auth.logout',
  'auth.logout_all',
  'auth.session_revoked',
  'auth.refresh_reuse_detected',
  'auth.password_changed',
  'auth.password_reset_requested',
  'auth.password_reset',
  'auth.email_verified',
  'auth.email_change_requested',
  'auth.email_changed',
  'auth.magic_link_requested',
  'auth.magic_link_login',
  'auth.oauth_login',
  'org.created',
  'org.updated',
  'org.deleted',
  'org.ownership_transferred',
  'member.role_changed',
  'member.removed',
  'member.left',
  'member.joined',
  'invitation.created',
  'invitation.resent',
  'invitation.revoked',
  'invitation.accepted',
  'team.visibility_changed',
  'team.member_added',
  'team.member_removed',
  'team.archived',
  'team.unarchived',
  'team.lead_changed',
  'api_key.created',
  'api_key.revoked',
  'webhook.created',
  'webhook.updated',
  'webhook.deleted',
  'webhook.secret_rotated',
  'integration.created',
  'integration.updated',
  'integration.deleted',
  'automation.created',
  'automation.updated',
  'automation.deleted',
  'project.deleted',
  'issue.deleted',
  'channel.archived',
  'channel.unarchived',
  'channel.member_added',
  'channel.member_removed',
  'channel.member_role_changed',
  'message.moderated',
  'document.deleted',
  'comment.deleted',
  'space.visibility_changed',
  'space.member_added',
  'space.member_removed',
  'space.archived',
] as const;

export const AUDIT_CATEGORIES = [
  ...new Set(AUDIT_ACTIONS.map((a) => a.split('.')[0]!)),
] as readonly string[];

export function actionsInCategory(category: string): string[] {
  return AUDIT_ACTIONS.filter((a) => a.startsWith(`${category}.`));
}

/** Split an action filter into its category and (optional) exact action. */
export function splitAction(action: string): { category: string; exact: string } {
  if (!action) return { category: '', exact: '' };
  const [category, rest] = action.split('.') as [string, string | undefined];
  return { category, exact: rest ? action : '' };
}

const ACTION_RE = /^[a-z_]+(\.[a-z_]*)?$/;

export function filtersFromSearchParams(params: Pick<URLSearchParams, 'get'>): AuditFilters {
  const action = (params.get('action') ?? '').trim().toLowerCase();
  const actorId = params.get('actor') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  return {
    action: ACTION_RE.test(action) && action.length <= 64 ? action : '',
    actorId: isUuid(actorId) ? actorId : '',
    from: isValidDateOnly(from) ? from : '',
    to: isValidDateOnly(to) ? to : '',
  };
}

/** URL query string for the filters (empty values omitted). */
export function filtersToSearchParams(filters: AuditFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.action) params.set('action', filters.action);
  if (filters.actorId) params.set('actor', filters.actorId);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  return params;
}

export type AuditRangeProblem = 'from_after_to' | null;

export function rangeProblem(filters: AuditFilters): AuditRangeProblem {
  if (filters.from && filters.to && compareDateOnly(filters.from, filters.to) > 0)
    return 'from_after_to';
  return null;
}

/** API query parameters for GET …/audit-logs (without cursor/limit). */
export function filtersToQuery(
  filters: AuditFilters,
  timeZone: string,
): { action?: string; actorId?: string; from?: string; to?: string } {
  const query: { action?: string; actorId?: string; from?: string; to?: string } = {};
  // A bare category ("member") becomes the prefix "member." so it cannot match "members_x".
  if (filters.action)
    query.action = filters.action.includes('.') ? filters.action : `${filters.action}.`;
  if (filters.actorId) query.actorId = filters.actorId;
  if (rangeProblem(filters)) return query;
  if (filters.from) query.from = startOfDayInTimeZone(filters.from, timeZone);
  if (filters.to) query.to = endOfDayExclusiveInTimeZone(filters.to, timeZone);
  return query;
}

export function hasActiveFilters(filters: AuditFilters): boolean {
  return Boolean(filters.action || filters.actorId || filters.from || filters.to);
}
