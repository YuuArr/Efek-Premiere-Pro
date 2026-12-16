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
      globals: {
        app: 'readonly', qe: 'readonly', $: 'readonly', File: 'readonly', Folder: 'readonly', Time: 'readonly', ProjectItemType: 'readonly',
        // Didefinisikan di host/util.jsx, dimuat ketikefek.jsx lewat $.evalFile.
        keJson: 'readonly', keJsonTeks: 'readonly', keTimecode: 'readonly', keDua: 'readonly', keBase64Decode: 'readonly', keBersihkanPath: 'readonly', keFolderDari: 'readonly',
        KE_BASE64: 'readonly', keCek: 'readonly', keDump: 'readonly', keDumpPilihan: 'readonly',
        KE_FOLDER_HOST: 'readonly',
      },
    },
    rules: {
      'no-redeclare': 'off',
      'no-use-before-define': 'off',
      // Fungsi top-level di file host adalah API global untuk file host lain dan panel.
      'no-unused-vars': ['error', { vars: 'local', caughtErrors: 'none' }],
    },
  },
  {
    files: ['test/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
];
