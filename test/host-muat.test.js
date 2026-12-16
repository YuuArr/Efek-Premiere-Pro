'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { buatPremiere, muatHost, jalankanDiHost } = require('./fakes/premiere.js');
const { skripMuat, skripPanggil } = require('../panel/js/jembatan.js');

const HOST = path.join(__dirname, '..', 'host');
const premiere = () => buatPremiere({ video: [[{ mulai: 0, akhir: 5 }]], pilih: [['v', 0, 0]] });

test('fileName_salah_tidak_melempar', () => {
  const ctx = muatHost(premiere(), { fileName: '' });
  assert.match(ctx.KE.galatMuat, /util\.jsx/);
});

test('folder_dari_panel_dipakai', () => {
  const ctx = muatHost(premiere(), { fileName: '', global: { KE_FOLDER_HOST: HOST } });
  assert.equal(ctx.KE.galatMuat, '');
  assert.equal(JSON.parse(ctx.KE.konteks()).ok, true);
});

test('skrip_muat_panel_memperbaiki_host', () => {
  const ctx = muatHost(premiere(), { fileName: '' });
  assert.equal(jalankanDiHost(ctx, skripMuat(HOST)), 'ok');
  assert.equal(JSON.parse(jalankanDiHost(ctx, skripPanggil('konteks'))).ok, true);
  assert.equal(typeof ctx.keJson, 'function');
});

test('skrip_muat_lapor_galat', () => {
  const ctx = muatHost(premiere(), { fileName: '' });
  assert.match(jalankanDiHost(ctx, skripMuat('/tidak/ada')), /^KE_GALAT:.*ketikefek\.jsx/);
});

test('panggilan_galat_tidak_melempar', () => {
  const ctx = vm.createContext({ KE: {} });
  assert.match(vm.runInContext(skripPanggil('konteks'), ctx), /^KE_GALAT:.*konteks/);
});
