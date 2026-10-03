import type { AppContext } from '../context';

/** Platform-level maintenance tasks (implemented by the worker platform). */
export const coreMaintenance = {
  expireInvitations: async (_ctx: AppContext) => undefined,
  cleanupSessions: async (_ctx: AppContext) => undefined,
  cleanupVerificationTokens: async (_ctx: AppContext) => undefined,
  retention: async (_ctx: AppContext) => undefined,
  purgeDeletedOrgs: async (_ctx: AppContext) => undefined,
  sweepEmails: async (_ctx: AppContext) => undefined,
};
