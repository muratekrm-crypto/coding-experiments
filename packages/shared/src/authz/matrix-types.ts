import type { Action, Resource } from './policy';

/** One authorization scenario; `expected` columns: owner, admin, member, guest, viewer, non-member. */
export interface MatrixScenario {
  id: string;
  /** Requirement-level resource name (Organization, Team, …). */
  resourceName: string;
  description: string;
  action: Action;
  resource: Resource;
  expected: readonly [boolean, boolean, boolean, boolean, boolean, boolean];
}
