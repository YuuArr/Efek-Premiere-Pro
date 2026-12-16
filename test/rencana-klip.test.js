'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rencanakan } = require('../panel/js/rencana.js');
const { GAYA_BAWAAN } = require('../panel/js/gaya.js');
const { buatKonteks } = require('./fixtures/konteks.js');

const REF = { track: 0, mulai: 10 };
const jalan = (id, nilai, ubah, gaya) => rencanakan(id, nilai || {}, buatKonteks(ubah), gaya || GAYA_BAWAAN);
const langkahProp = (r, properti) => r.langkah.find((l) => l.properti === properti);
const dekat = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test('tanpa_klip_video_ditolak', () => {
  assert.deepEqual(jalan('zoom-pelan', {}, { pilih: [] }), { ok: false, pesan: 'Pilih klip video dulu di timeline.' });
});

test('efek_tidak_dikenal_ditolak', () => {
  assert.equal(jalan('tidak-ada').ok, false);
});

test('zoom_pelan_masuk_dan_keluar', () => {
  const r = jalan('zoom-pelan');
  assert.equal(r.ok, true);
  assert.deepEqual(r.langkah, [
    { op: 'kunci', klip: REF, komponen: 'Motion', properti: 'Scale', kunci: [[0, 100], [5, 104]] },
  ]);
  assert.deepEqual(langkahProp(jalan('zoom-pelan', { arah: 'keluar' }), 'Scale').kunci, [[0, 104], [5, 100]]);
});

test('nilai_dijepit_ke_rentang', () => {
  assert.deepEqual(langkahProp(jalan('zoom-pelan', { akhir: 999 }), 'Scale').kunci, [[0, 100], [5, 200]]);
});

test('ken_burns_kanan_dan_atas', () => {
  const r = jalan('ken-burns');
  assert.deepEqual(langkahProp(r, 'Scale').kunci, [[0, 100], [5, 110]]);
  assert.deepEqual(langkahProp(r, 'Position').kunci, [[0, [0.475, 0.5]], [5, [0.525, 0.5]]]);
  assert.deepEqual(langkahProp(jalan('ken-burns', { geser: 'atas' }), 'Position').kunci, [[0, [0.5, 0.525]], [5, [0.5, 0.475]]]);
});

test('zoom_titik', () => {
  const r = jalan('zoom-titik', { titik: [0.8, 0.3] });
  assert.deepEqual(r.langkah, [
    { op: 'nilai', klip: REF, komponen: 'Motion', properti: 'Anchor Point', nilai: [0.8, 0.3] },
    { op: 'nilai', klip: REF, komponen: 'Motion', properti: 'Position', nilai: [0.8, 0.3] },
    { op: 'kunci', klip: REF, komponen: 'Motion', properti: 'Scale', kunci: [[0, 100], [5, 140]] },
  ]);
});

test('guncangan_deterministik', () => {
  const r = jalan('guncangan');
  assert.equal(r.ok, true);
  const kunci = langkahProp(r, 'Position').kunci;
  assert.equal(kunci.length, 7);
  dekat(kunci[0][0], 2);
  dekat(kunci[6][0], 2 + 6 / 24);
  assert.deepEqual(kunci[6][1], [0.5, 0.5]);
  for (const [, [x, y]] of kunci) {
    assert.ok(Math.abs(x - 0.5) <= 12 / 1080 + 1e-9, `x ${x}`);
    assert.ok(Math.abs(y - 0.5) <= 12 / 1920 + 1e-9, `y ${y}`);
  }
  assert.ok(kunci.slice(0, 6).some(([, p]) => p[0] !== 0.5 || p[1] !== 0.5), 'harus benar-benar bergetar');
  assert.deepEqual(jalan('guncangan'), r);
});

test('guncangan_dekat_akhir_digeser_masuk', () => {
  const kunci = langkahProp(jalan('guncangan', {}, { seq: { lebar: 1080, tinggi: 1920, fps: 24, playhead: 14.95 } }), 'Position').kunci;
  dekat(kunci[6][0], 5);
});

test('guncangan_playhead_di_luar_klip_ditolak', () => {
  const r = jalan('guncangan', {}, { seq: { lebar: 1080, tinggi: 1920, fps: 24, playhead: 20 } });
  assert.equal(r.ok, false);
  assert.match(r.pesan, /playhead/i);
});

test('blur_bertahap', () => {
  const r = jalan('blur-bertahap');
  assert.deepEqual(r.langkah, [
    { op: 'efek', klip: REF, nama: 'Gaussian Blur' },
    { op: 'kunci', klip: REF, komponen: 'Gaussian Blur', properti: 'Blurriness', kunci: [[4, 0], [5, 15]] },
  ]);
});

test('grain_noise', () => {
  assert.deepEqual(jalan('grain').langkah, [
    { op: 'efek', klip: REF, nama: 'Noise' },
    { op: 'nilai', klip: REF, komponen: 'Noise', properti: 'Amount of Noise', nilai: 6 },
  ]);
});

test('hangat_redup_intensitas', () => {
  const r = jalan('hangat-redup', { intensitas: 50 });
  assert.deepEqual(r.langkah[0], { op: 'efek', klip: REF, nama: 'Lumetri Color' });
  const v = (p) => langkahProp(r, p).nilai;
  dekat(v('Temperature'), 7.5);
  dekat(v('Exposure'), -0.15);
  dekat(v('Contrast'), 5);
  dekat(v('Saturation'), 92.5);
  dekat(v('Amount'), -0.5);
  assert.ok(r.langkah.every((l) => l.op === 'efek' || l.komponen === 'Lumetri Color'));
});

test('saturasi_dan_vignette_memakai_lumetri', () => {
  assert.deepEqual(jalan('saturasi').langkah, [
    { op: 'efek', klip: REF, nama: 'Lumetri Color' },
    { op: 'nilai', klip: REF, komponen: 'Lumetri Color', properti: 'Saturation', nilai: 70 },
  ]);
  assert.equal(langkahProp(jalan('vignette'), 'Amount').nilai, -2);
});

test('perlambat_faktor', () => {
  assert.deepEqual(jalan('perlambat').langkah, [{ op: 'kecepatan', klip: REF, faktor: 0.8 }]);
});

test('perlambat_gambar_diam_ditolak', () => {
  const r = jalan('perlambat', {}, { pilih: [{ track: 0, mulai: 10, akhir: 15, inPoint: 0, nama: 'p.png', diam: true }] });
  assert.equal(r.ok, false);
  assert.match(r.pesan, /gambar diam/i);
});

test('bisukan', () => {
  assert.deepEqual(jalan('bisukan').langkah, [{ op: 'bisukan', klip: REF }]);
});

test('banyak_klip', () => {
  const r = jalan('ken-burns', {}, {
    pilih: [
      { track: 0, mulai: 10, akhir: 15, inPoint: 2, nama: 'a.mp4', diam: false },
      { track: 1, mulai: 20, akhir: 22, inPoint: 0, nama: 'b.png', diam: true },
    ],
  });
  assert.equal(r.ringkas, 'Ken Burns · 2 klip');
  assert.equal(r.langkah.length, 4);
  assert.deepEqual(langkahProp({ langkah: r.langkah.slice(2) }, 'Scale').kunci, [[0, 100], [2, 110]]);
  assert.deepEqual(r.langkah[2].klip, { track: 1, mulai: 20 });
});
