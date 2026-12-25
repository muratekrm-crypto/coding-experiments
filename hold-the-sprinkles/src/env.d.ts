/// <reference types="vite/client" />

/** True in development and test builds; false in production, where src/testhooks is compiled out. */
declare const __TEST_HOOKS__: boolean;

/**
 * True in the trial shift's build only (`npm run build:trial`, src/app/trial.ts), so that no other holds its code but the
 * dev and test builds, where the address `?trial=1` asks for it.
 */
declare const __TRIAL__: boolean;
