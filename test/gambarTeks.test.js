'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { tataTeks, bungkus } = require('../panel/js/gambarTeks.js');
const { GAYA_BAWAAN } = require('../panel/js/gaya.js');

// Lebar palsu: 0.5 x ukuran per karakter (+ spasi huruf).
const ukurLebar = (teks, ukuran, spasiEm) => teks.length * ukuran * (0.5 + (spasiEm || 0));
const tata = (o) => tataTeks(Object.assign({ gaya: GAYA_BAWAAN, ukurLebar }, o));

test('bungkus_kata', () => {
  assert.deepEqual(bungkus('satu dua tiga empat', 40, (t) => t.length * 5), ['satu dua', 'tiga', 'empat']);
  assert.deepEqual(bungkus('kata\nbaru', 1000, (t) => t.length), ['kata', 'baru']);
  assert.deepEqual(bungkus('superpanjangsekali', 10, (t) => t.length * 5), ['superpanjangsekali']);
});

test('tata_dramatis_vertikal', () => {
  const t = tata({ jenis: 'dramatis', teks: 'Yang tidak pernah bisa ia kuasai adalah dirinya sendiri dan semua orang', lebar: 1080, tinggi: 1920 });
  assert.equal(t.latar, '#000000');
  assert.ok(t.baris.length > 1);
  for (const b of t.baris) {
    assert.equal(b.ukuran, 72);
    assert.equal(b.x, 540);
    assert.equal(b.rata, 'center');
    assert.equal(b.warna, '#F3E3C3');
    assert.equal(b.font, '600 72px "Cormorant Garamond"');
    assert.ok(ukurLebar(b.teks, 72) <= 864 || !b.teks.includes(' '), b.teks);
  }
  const tengah = (t.baris[0].y + t.baris[t.baris.length - 1].y) / 2;
  assert.ok(Math.abs(tengah - 960) < 1e-6);
});

test('tata_horizontal_skala', () => {
  const t = tata({ jenis: 'dramatis', teks: 'Halo', lebar: 1920, tinggi: 1080 });
  assert.equal(t.baris[0].ukuran, 72);
  assert.equal(t.baris[0].x, 960);
  const kecil = tata({ jenis: 'dramatis', teks: 'Halo', lebar: 1280, tinggi: 720 });
  assert.equal(kecil.baris[0].ukuran, 48);
});

test('tata_bab_dua_bagian', () => {
  const t = tata({ jenis: 'bab', kecil: 'Lapisan 2', judul: 'Topeng', lebar: 1920, tinggi: 1080 });
  assert.equal(t.latar, '#000000');
  assert.equal(t.baris[0].teks, 'LAPISAN 2');
  assert.equal(t.baris[0].font, '400 24px "Inter"');
  assert.equal(t.baris[0].spasi, 0.3);
  assert.equal(t.baris[1].teks, 'Topeng');
  assert.equal(t.baris[1].ukuran, 80);
  assert.ok(t.baris[0].y < t.baris[1].y);
});

test('tata_nama_kiri_bawah', () => {
  const t = tata({ jenis: 'nama', teks: 'Victor von Doom', lebar: 1080, tinggi: 1920 });
  assert.equal(t.latar, null);
  assert.equal(t.baris[0].x, 1080 * 0.06);
  assert.equal(t.baris[0].rata, 'left');
  assert.ok(t.baris[0].y >= 1920 * 0.85);
  assert.ok(t.baris[0].y < 1920);
});
