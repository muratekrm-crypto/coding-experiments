import auth from './auth';
import common from './common';
import nav from './nav';
import onboarding from './onboarding';
import settings from './settings';

/**
 * English source catalog. Each feature owns a namespace file; add the Turkish file with the
 * same keys (the `satisfies Messages<…>` check makes a missing key a type error).
 */
export const en = { common, auth, nav, onboarding, settings };
