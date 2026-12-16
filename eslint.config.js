'use strict';
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/**'] },
  js.configs.recommended,
  {
    // Panel runs in CEP 9 Chromium 61, without Node.
    files: ['panel/**/*.js'],
    languageOptions: {
      ecmaVersion: 2017,
      sourceType: 'script',
      globals: { ...globals.browser, module: 'readonly', require: 'readonly' },
    },
    // Chromium 61 has no optional catch binding, so `catch (e)` with unused e is normal.
    rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }] },
  },
  {
    // ExtendScript is ES3: no let/const, arrows, JSON.
    files: ['host/**/*.jsx'],
    languageOptions: {
      ecmaVersion: 3,
      sourceType: 'script',
      globals: { app: 'readonly', qe: 'readonly', $: 'readonly', File: 'readonly', Folder: 'readonly', Time: 'readonly', ProjectItemType: 'readonly' },
    },
    rules: { 'no-redeclare': 'off', 'no-use-before-define': 'off' },
  },
  {
    files: ['test/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
];
