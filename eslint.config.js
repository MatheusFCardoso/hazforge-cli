import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'artifacts/**',
      // Local editor-extension runtime state, self-ignored by its own
      // .gitignore and never part of the project (Copilot modernization hooks
      // and SAP UI5 tools). Other .github content remains linted.
      '.github/modernize/**',
      '.ui5-tools/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
);
