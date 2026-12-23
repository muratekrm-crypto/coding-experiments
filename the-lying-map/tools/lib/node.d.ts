// Just enough of Node's types for the tests and tools, so that no package is needed for them.
// Anything not described here is `any`.
declare module 'node:*';

declare module 'node:test' {
  export interface TestContext {
    name: string;
    skip(why?: string): void;
    diagnostic(text: string): void;
    test: typeof test;
  }
  interface Options { skip?: boolean | string; only?: boolean; todo?: boolean | string; timeout?: number; concurrency?: number | boolean }
  type Body = (t: TestContext) => unknown;
  export function test(name: string, body: Body): Promise<void>;
  export function test(name: string, options: Options, body: Body): Promise<void>;
  export { test as it };
  export function describe(name: string, body: () => void): void;
  export function describe(name: string, options: Options, body: () => void): void;
  export function before(body: () => unknown): void;
  export function after(body: () => unknown): void;
  export function beforeEach(body: () => unknown): void;
  export function afterEach(body: () => unknown): void;
  export default test;
}

declare module 'node:assert/strict' {
  type Why = string | Error;
  interface Assert {
    (value: unknown, why?: Why): asserts value;
    ok(value: unknown, why?: Why): asserts value;
    equal<T>(actual: unknown, expected: T, why?: Why): asserts actual is T;
    notEqual(actual: unknown, expected: unknown, why?: Why): void;
    deepEqual<T>(actual: unknown, expected: T, why?: Why): asserts actual is T;
    notDeepEqual(actual: unknown, expected: unknown, why?: Why): void;
    match(text: string, pattern: RegExp, why?: Why): void;
    doesNotMatch(text: string, pattern: RegExp, why?: Why): void;
    throws(body: () => unknown, expected?: unknown, why?: Why): void;
    doesNotThrow(body: () => unknown, why?: Why): void;
    rejects(body: Promise<unknown> | (() => Promise<unknown>), expected?: unknown, why?: Why): Promise<void>;
    fail(why?: Why): never;
  }
  const assert: Assert;
  export default assert;
}

declare const process: any;

interface ImportMeta {
  readonly dirname: string;
  readonly filename: string;
  readonly main?: boolean;
}
