export * from './types.js';
export * from './policy.js';
export * from './matrix.js';

import type { ApiKeyScope, OrgRole, TeamRole } from '../constants.js';
import type { Principal } from './types.js';

/** Convenience constructor used by the server's principal loader and by tests. */
export function makePrincipal(input: {
  userId: string;
  orgId: string;
  role: OrgRole;
  teams?: Iterable<readonly [string, TeamRole]>;
  scopes?: Iterable<ApiKeyScope> | null;
  membersCanInvite?: boolean;
}): Principal {
  const principal: Principal = {
    userId: input.userId,
    orgId: input.orgId,
    role: input.role,
    teams: new Map(input.teams ?? []),
    orgSettings: { membersCanInvite: input.membersCanInvite ?? true },
  };
  if (input.scopes) principal.scopes = new Set(input.scopes);
  return principal;
}
