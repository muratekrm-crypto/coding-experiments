// Mutation testing for the security- and correctness-critical pure logic shared by the API and
// the web app. Run: pnpm --filter @nexus/shared test:mutation (report in reports/mutation/).
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  coverageAnalysis: 'perTest',
  mutate: [
    'src/authz/policy.ts',
    'src/utils/richtext.ts',
    'src/utils/pagination.ts',
    'src/utils/base64url.ts',
    'src/utils/slug.ts',
    'src/utils/identifiers.ts',
    'src/utils/dates.ts',
    'src/utils/recurrence.ts',
    'src/utils/routes.ts',
    'src/workflow/validate.ts',
  ],
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  concurrency: 2,
  timeoutMS: 20000,
  thresholds: { high: 85, low: 70, break: 60 },
  tempDirName: '.stryker-tmp',
};
