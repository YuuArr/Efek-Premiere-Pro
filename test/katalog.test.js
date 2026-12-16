'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { KATALOG, cariEfek, nilaiBawaan } = require('../panel/js/katalog.js');

const URUTAN = [
  'hangat-redup', 'grain', 'debu', 'bisukan', 'zoom-pelan', 'zoom-titik', 'ken-burns', 'perlambat',
  'guncangan', 'kilat-putih', 'dissolve', 'fade-hitam', 'blur-bertahap', 'saturasi', 'vignette',
  'teks-dramatis', 'kartu-bab', 'freeze-nama',
];
const JENIS = ['komponen', 'gerak', 'transisi', 'overlay', 'teks', 'kecepatan', 'audio', 'freeze'];
const SASARAN = ['pilihan', 'playhead', 'potongan'];

test('ada_18_efek_id_unik', () => {
  assert.equal(KATALOG.length, 18);
  assert.equal(new Set(KATALOG.map((e) => e.id)).size, 18);
  assert.deepEqual(KATALOG.map((e) => e.id), URUTAN);
});

test('bentuk_efek_valid', () => {
  for (const e of KATALOG) {
    assert.ok(e.nama && typeof e.nama === 'string', e.id);
    assert.ok(Array.isArray(e.sinonim) && e.sinonim.length > 0, e.id);
    assert.ok(JENIS.includes(e.jenis), `${e.id} jenis ${e.jenis}`);
    assert.ok(SASARAN.includes(e.sasaran), `${e.id} sasaran ${e.sasaran}`);
    assert.equal(e.live, !['transisi', 'overlay', 'teks', 'freeze'].includes(e.jenis), `${e.id} live`);
    assert.ok(Array.isArray(e.parameter), e.id);
  }
});

test('sinonim_spec_terdaftar', () => {
  const g = cariEfek('grain').sinonim;
  for (const s of ['noise', 'film grain', 'overlay grain']) assert.ok(g.includes(s), s);
  assert.ok(cariEfek('perlambat').sinonim.includes('slow motion'));
  assert.ok(cariEfek('kilat-putih').sinonim.includes('dip to white'));
  assert.equal(cariEfek('tidak-ada'), undefined);
});

test('bawaan_sesuai_spec', () => {
  const harap = {
    'zoom-pelan': { akhir: 104, arah: 'masuk' },
    'zoom-titik': { akhir: 140, titik: [0.5, 0.5] },
    'ken-burns': { akhir: 110, geser: 'kanan', jarak: 5 },
    perlambat: { persen: 80 },
    guncangan: { frame: 6, amplitudo: 12 },
    'kilat-putih': { frame: 4 },
    dissolve: { frame: 12 },
    'fade-hitam': { detik: 1 },
    'blur-bertahap': { akhir: 15, detik: 1 },
    saturasi: { nilai: 70 },
    vignette: { nilai: -2 },
    grain: { mode: 'noise', noise: 6, opacity: 20 },
    debu: { opacity: 60 },
    'teks-dramatis': { detik: 4 },
    'kartu-bab': { detik: 3, kecil: 'LAPISAN 1' },
    'freeze-nama': { detik: 3 },
    'hangat-redup': { intensitas: 100 },
  };
  for (const [id, sub] of Object.entries(harap)) {
    const b = nilaiBawaan(cariEfek(id));
    for (const [k, v] of Object.entries(sub)) assert.deepEqual(b[k], v, `${id}.${k}`);
  }
});

test('param_teks_ada', () => {
  const ids = (id) => cariEfek(id).parameter.filter((p) => p.tipe === 'teks').map((p) => p.id);
  assert.deepEqual(ids('teks-dramatis'), ['teks']);
  assert.deepEqual(ids('kartu-bab'), ['kecil', 'judul']);
  assert.deepEqual(ids('freeze-nama'), ['nama']);
});

test('param_angka_punya_rentang', () => {
  for (const e of KATALOG) {
    for (const p of e.parameter.filter((x) => x.tipe === 'angka')) {
      assert.ok(typeof p.min === 'number' && typeof p.max === 'number', `${e.id}.${p.id}`);
      assert.ok(p.min <= p.bawaan && p.bawaan <= p.max && p.min < p.max, `${e.id}.${p.id} rentang`);
    }
    for (const p of e.parameter.filter((x) => x.tipe === 'pilihan')) {
      assert.ok(p.opsi.some((o) => o.nilai === p.bawaan), `${e.id}.${p.id} bawaan ada di opsi`);
    }
  }
});

test('nilai_bawaan_salinan_baru', () => {
  const a = nilaiBawaan(cariEfek('zoom-titik'));
  a.titik[0] = 0.9;
  assert.deepEqual(nilaiBawaan(cariEfek('zoom-titik')).titik, [0.5, 0.5]);
});
