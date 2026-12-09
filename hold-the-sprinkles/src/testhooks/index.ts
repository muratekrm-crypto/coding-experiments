// Test hooks: development and test builds only. vite.config.ts defines
// __TEST_HOOKS__ as false for production, so this module is never bundled
// there (tests/e2e/smoke.spec.ts proves it).

export interface TestHooks {
  /** Marker string the production-build test searches for. */
  marker: 'hts-test-hooks';
  info: Record<string, unknown>;
}

declare global {
  interface Window {
    __hts?: TestHooks;
  }
}

export function installTestHooks(info: Record<string, unknown>): void {
  window.__hts = { marker: 'hts-test-hooks', info };
}
