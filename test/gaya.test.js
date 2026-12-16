'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { GAYA_BAWAAN, KUNCI, muat, simpan, validasi, eksporJson, imporJson } = require('../panel/js/gaya.js');

function storage(awal) {
  const isi = Object.assign({}, awal);
  return {
    isi,
    getItem: (k) => (k in isi ? isi[k] : null),
    setItem: (k, v) => { isi[k] = String(v); },
  };
}

test('bawaan_sesuai_spec', () => {
  assert.equal(KUNCI, 'ketikEfek.gaya');
  assert.equal(GAYA_BAWAAN.fontJudul, 'Cormorant Garamond');
  assert.equal(GAYA_BAWAAN.beratJudul, 600);
  assert.equal(GAYA_BAWAAN.ukuranDramatis, 72);
  assert.equal(GAYA_BAWAAN.ukuranBab, 80);
  assert.equal(GAYA_BAWAAN.fontKecil, 'Inter');
  assert.equal(GAYA_BAWAAN.ukuranKecil, 24);
  assert.equal(GAYA_BAWAAN.spasiKecil, 0.3);
  assert.equal(GAYA_BAWAAN.warna, '#F3E3C3');
  assert.equal(GAYA_BAWAAN.frameMuncul, 12);
  assert.deepEqual(GAYA_BAWAAN.durasi, { dramatis: 4, bab: 3, freeze: 3 });
  assert.deepEqual(GAYA_BAWAAN.lumetri, { suhu: 15, eksposur: -0.3, kontras: 10, saturasi: 85, vignette: -1 });
  assert.deepEqual(GAYA_BAWAAN.blend, { overlay: null, screen: null });
  assert.equal(GAYA_BAWAAN.fileDebu, '');
  assert.equal(GAYA_BAWAAN.fileGrain, '');
  assert.deepEqual(validasi(GAYA_BAWAAN), []);
});

test('muat_kosong_bawaan', () => {
  assert.deepEqual(muat(storage()), GAYA_BAWAAN);
});

test('muat_json_rusak_bawaan', () => {
  assert.deepEqual(muat(storage({ [KUNCI]: '{rusak' })), GAYA_BAWAAN);
  assert.deepEqual(muat(storage({ [KUNCI]: '[1,2]' })), GAYA_BAWAAN);
});

test('muat_sebagian_digabung', () => {
  const g = muat(storage({ [KUNCI]: JSON.stringify({ warna: '#FFFFFF', lumetri: { suhu: 20 }, blend: { screen: 3 } }) }));
  assert.equal(g.warna, '#FFFFFF');
  assert.equal(g.fontJudul, 'Cormorant Garamond');
  assert.equal(g.lumetri.suhu, 20);
  assert.equal(g.lumetri.saturasi, 85);
  assert.deepEqual(g.blend, { overlay: null, screen: 3 });
});

test('muat_tidak_mengubah_bawaan', () => {
  const g = muat(storage());
  g.durasi.dramatis = 99;
  assert.equal(GAYA_BAWAAN.durasi.dramatis, 4);
});

test('validasi_warna', () => {
  const pesan = validasi(Object.assign({}, GAYA_BAWAAN, { warna: 'merah' }));
  assert.equal(pesan.length, 1);
  assert.match(pesan[0], /warna/i);
});

test('validasi_ukuran_dan_durasi', () => {
  assert.equal(validasi(Object.assign({}, GAYA_BAWAAN, { ukuranDramatis: 0 })).length, 1);
  assert.equal(validasi(Object.assign({}, GAYA_BAWAAN, { durasi: { dramatis: -1, bab: 3, freeze: 3 } })).length, 1);
  assert.equal(validasi(Object.assign({}, GAYA_BAWAAN, { frameMuncul: 2.5 })).length, 1);
  assert.equal(validasi(Object.assign({}, GAYA_BAWAAN, { blend: { overlay: -1, screen: null } })).length, 1);
  assert.equal(validasi(Object.assign({}, GAYA_BAWAAN, { fontJudul: '  ' })).length, 1);
});

test('simpan_menolak_yang_tidak_valid', () => {
  const s = storage();
  const r = simpan(s, Object.assign({}, GAYA_BAWAAN, { warna: 'x' }));
  assert.equal(r.ok, false);
  assert.match(r.pesan, /warna/i);
  assert.equal(s.isi[KUNCI], undefined);
});

test('simpan_lalu_muat', () => {
  const s = storage();
  assert.deepEqual(simpan(s, Object.assign({}, GAYA_BAWAAN, { fileDebu: 'D:\\stok\\debu.mp4' })), { ok: true });
  assert.equal(muat(s).fileDebu, 'D:\\stok\\debu.mp4');
});

test('simpan_storage_penuh', () => {
  const s = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
  const r = simpan(s, GAYA_BAWAAN);
  assert.equal(r.ok, false);
  assert.ok(r.pesan.length > 0);
});

test('ekspor_impor_bolak_balik', () => {
  const g = Object.assign({}, GAYA_BAWAAN, { warna: '#123ABC' });
  const r = imporJson(eksporJson(g));
  assert.equal(r.ok, true);
  assert.deepEqual(r.gaya, g);
});

test('impor_rusak_atau_tidak_valid', () => {
  assert.equal(imporJson('bukan json').ok, false);
  const r = imporJson(JSON.stringify({ warna: 'biru' }));
  assert.equal(r.ok, false);
  assert.match(r.pesan, /warna/i);
});
