'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { KATALOG } = require('../panel/js/katalog.js');
const { normalisasi, levenshtein, cari } = require('../panel/js/cari.js');

const pertama = (q, pakai) => cari(q, KATALOG, pakai)[0]?.id;
const ids = (q) => cari(q, KATALOG).map((e) => e.id);

test('normalisasi', () => {
  assert.equal(normalisasi('  Ken-Burns!!  Pelan '), 'ken burns pelan');
  assert.equal(normalisasi('Zoom   ke "Balon"'), 'zoom ke balon');
});

test('levenshtein', () => {
  assert.equal(levenshtein('vignete', 'vignette'), 1);
  assert.equal(levenshtein('', 'abc'), 3);
  assert.equal(levenshtein('sama', 'sama'), 0);
});

test('cocok_persis_menang', () => {
  assert.equal(pertama('ken burns'), 'ken-burns');
  assert.equal(pertama('Ken Burns'), 'ken-burns');
});

test('awalan', () => {
  assert.equal(pertama('perlam'), 'perlambat');
});

test('sinonim_inggris', () => {
  assert.equal(pertama('slow motion'), 'perlambat');
  assert.equal(pertama('shake'), 'guncangan');
  assert.equal(pertama('dip to white'), 'kilat-putih');
});

test('salah_ketik', () => {
  assert.equal(pertama('vignete'), 'vignette');
  assert.equal(pertama('disolve'), 'dissolve');
  assert.equal(pertama('slow motoin'), 'perlambat');
  assert.doesNotThrow(() => cari('blr', KATALOG));
});

test('levenshtein_dibatasi_panjang', () => {
  assert.ok(!ids('zom').includes('kartu-bab'));
  assert.deepEqual(ids('bub'), []);
});

test('seri_dipecah_pemakaian', () => {
  assert.equal(pertama('zoom'), 'zoom-pelan');
  assert.equal(pertama('zoom', { 'zoom-titik': 5 }), 'zoom-titik');
});

test('kosong_atau_spasi', () => {
  assert.deepEqual(cari('  ', KATALOG), []);
  assert.deepEqual(cari('', KATALOG), []);
});

test('maks_6', () => {
  assert.ok(cari('a', KATALOG).length <= 6);
  assert.ok(cari('a', KATALOG).length > 0);
});
