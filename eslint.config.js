import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Lint, code analysis (sonarjs) and risky-code checks (security) in one run.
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
  // Scripts and the Playwright tests run in Node, not the browser.
  {
    files: ['scripts/**/*.js', 'e2e/**/*.ts', 'playwright.config.ts'],
    languageOptions: {
      globals: globals.node,
    },
  },
]);
