import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    ignores: ['src/zod.ts'],
    rules: { 'no-restricted-imports': ['error', { name: 'zod', message: "Import it from './zod.js', which configures it." }] },
  },
);
