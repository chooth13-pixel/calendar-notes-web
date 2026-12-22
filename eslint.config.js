import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import aaaComments from './scripts/eslint/aaa-comments.js';

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'test-results',
    'playwright-report',
    'scripts/tests/bats',
    'scripts/tests/test_helper',
  ]),
  {
    files: ['**/*.{js,ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      sonarjs.configs.recommended,
      security.configs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: [
      'scripts/**/*.{js,ts}',
      'e2e/**/*.ts',
      'media/**/*.ts',
      'view-timing/**/*.ts',
      'playwright.config.ts',
    ],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['load-test/**/*.js'],
    languageOptions: {
      globals: { __ENV: 'readonly' },
    },
  },
  {
    files: ['src/**/*.test.{ts,tsx}', 'scripts/tests/**/*.test.{ts,js}'],
    plugins: { local: { rules: { 'aaa-comments': aaaComments } } },
    rules: { 'local/aaa-comments': 'error' },
  },
]);
