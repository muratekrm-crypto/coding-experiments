/**
 * Unit tests cover the pure-TS engine and data layers, so we run them in a
 * plain node environment via ts-jest — no React Native runtime needed.
 * (Component tests would add jest-expo as a separate project.)
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          module: 'commonjs',
          moduleResolution: 'node',
          target: 'es2020',
          strict: true,
          esModuleInterop: true,
          skipLibCheck: true,
          types: ['jest', 'node'],
        },
        diagnostics: { ignoreCodes: [151001] },
      },
    ],
  },
};
