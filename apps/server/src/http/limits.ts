export { LIMITS } from '@nexus/shared';

/** Default JSON body limit: generous enough for a large rich-text document, small enough to bound parsing cost. */
export const MAX_PAGE_BODY = 1024 * 1024;
