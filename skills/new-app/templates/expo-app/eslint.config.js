// @ts-check
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');
const security = require('eslint-plugin-security');
const tseslint = require('typescript-eslint');

module.exports = defineConfig([
  {
    ignores: ['dist/', 'coverage/', 'node_modules/', '.expo/', 'ios/', 'android/', 'expo-env.d.ts'],
  },
  expoConfig,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: __dirname } },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  { files: ['*.js'], languageOptions: { globals: globals.node } },
  security.configs.recommended,
  { rules: { 'no-console': 'error' } },
  {
    // jest.fn() mocks are asserted as `expect(repo.create)`, which this rule can't tell from a method.
    files: ['**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/unbound-method': 'off' },
  },
]);
