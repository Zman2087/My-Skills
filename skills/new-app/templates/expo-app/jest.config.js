/** Jest with the Expo preset (native-like environment, babel-preset-expo). */
module.exports = {
  preset: 'jest-expo',
  clearMocks: true,
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/app/**', // route files only wire screens; the screens are tested
    '!src/test/**',
    '!**/*.test.{ts,tsx}',
  ],
  coverageThreshold: { global: { lines: 80, statements: 80, functions: 80, branches: 70 } },
  coverageReporters: ['text-summary', 'lcov'],
};
