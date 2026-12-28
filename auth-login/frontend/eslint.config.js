import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Import boundaries between app/, features/ and shared/. */
const restrict = (files, patterns) => ({
  files,
  ignores: ['**/*.test.{ts,tsx}'],
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

export default defineConfig(
  globalIgnores(['dist']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  // Served as is: a classic script that runs before the application
  { files: ['public/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['server.mjs'], languageOptions: { globals: globals.node } },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/shared/ui/**', 'src/test/**', '**/*.test.tsx'],
    extends: [reactRefresh.configs.vite],
  },
  restrict(['src/shared/**/*.{ts,tsx}'], [
    { regex: '^@/(app|features)(/|$)', message: 'shared/ must not import from app/ or features/.' },
    { regex: '^(\\.\\./)+(app|features)(/|$)', message: 'shared/ must not import from app/ or features/.' },
  ]),
  restrict(['src/features/**/*.{ts,tsx}'], [
    { regex: '^@/features/[^/]+/', message: 'Use another feature only through its index.' },
    { regex: '^\\.\\./\\.\\./', message: 'Do not leave the feature with relative paths.' },
    { regex: '^@/app/(?!routes$)', message: 'Features may only import the route paths from app/.' },
  ]),
  restrict(['src/app/**/*.{ts,tsx}'], [
    { regex: '^@/features/[^/]+/', message: 'Use a feature only through its index.' },
    { regex: '^(\\.\\./)+features/', message: 'Use a feature only through its index.' },
  ]),
);
