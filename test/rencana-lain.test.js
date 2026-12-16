'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rencanakan, potonganTerdekat, trackKosong, pathMedia } = require('../panel/js/rencana.js');
const { GAYA_BAWAAN } = require('../panel/js/gaya.js');
const { buatKonteks } = require('./fixtures/konteks.js');

const gayaDengan = (ubah) => Object.assign(JSON.parse(JSON.stringify(GAYA_BAWAAN)), ubah);
const SEQ = (playhead) => ({ lebar: 1080, tinggi: 1920, fps: 24, playhead });
const jalan = (id, nilai, ubah, gaya, aset) => rencanakan(id, nilai || {}, buatKonteks(ubah), gaya || GAYA_BAWAAN, aset);
const MEDIA = 'D:\\Ada Tapinya\\KetikEfek_media\\';

test('path_media', () => {
  assert.equal(pathMedia('D:\\Ada Tapinya', 'a.png'), MEDIA + 'a.png');
  assert.equal(pathMedia('D:\\Ada Tapinya\\', 'a.png'), MEDIA + 'a.png');
});

test('track_kosong', () => {
  const ktx = buatKonteks({ tracks: [[[10, 15]], [[0, 11]], [], []] });
  assert.equal(trackKosong(ktx, 10, 15, 1), 2);
  assert.equal(trackKosong(ktx, 10, 15, 1, true), 3);
  assert.equal(trackKosong(ktx, 11, 15, 1), 1);
  assert.equal(trackKosong(buatKonteks({ tracks: [[[10, 15]], [[0, 20]]] }), 10, 15, 1), null);
});

test('potongan_terdekat', () => {
  const ktx = buatKonteks({ pilih: [], tracks: [[[0, 10], [10, 20]], [], []], seq: SEQ(10.4) });
  assert.deepEqual(potonganTerdekat(ktx), { klip: { track: 0, mulai: 10 }, diAwal: true, detik: 10 });
  ktx.seq = SEQ(12);
  assert.equal(potonganTerdekat(ktx), null);
});

test('transisi_tanpa_potongan_ditolak', () => {
  const r = jalan('dissolve', {}, { pilih: [], tracks: [[[0, 10], [10, 20]]], seq: SEQ(12) });
  assert.equal(r.ok, false);
  assert.match(r.pesan, /potongan/);
});

test('dissolve_12_frame', () => {
  const r = jalan('dissolve', {}, { pilih: [], tracks: [[[0, 10], [10, 20]], [], []], seq: SEQ(10.4) });
  assert.deepEqual(r.langkah, [
    { op: 'transisi', klip: { track: 0, mulai: 10 }, nama: 'Cross Dissolve', diAwal: true, durasiTC: '00:00:00:12' },
  ]);
});

test('fade_hitam_di_akhir_klip', () => {
  const r = jalan('fade-hitam', {}, { pilih: [], tracks: [[[0, 10]]], seq: SEQ(9.6) });
  assert.deepEqual(r.langkah, [
    { op: 'transisi', klip: { track: 0, mulai: 0 }, nama: 'Dip to Black', diAwal: false, durasiTC: '00:00:01:00' },
  ]);
});

test('kilat_putih', () => {
  const r = jalan('kilat-putih', {}, { pilih: [], tracks: [[[0, 10], [10, 20]]], seq: SEQ(10) });
  assert.equal(r.langkah[0].nama, 'Dip to White');
  assert.equal(r.langkah[0].durasiTC, '00:00:00:04');
});

test('transisi_utamakan_track_klip_pilihan', () => {
  const r = jalan('dissolve', {}, {
    pilih: [{ track: 1, mulai: 10.2, akhir: 30, inPoint: 0, nama: 'b', diam: false }],
    tracks: [[[0, 10], [10, 20]], [[5, 10.2], [10.2, 30]], []],
    seq: SEQ(10.1),
  });
  assert.deepEqual(r.langkah[0].klip, { track: 1, mulai: 10.2 });
});

test('overlay_tanpa_track_kosong_ditolak', () => {
  const r = jalan('debu', {}, { tracks: [[[10, 15]], [[9, 11]], [[14, 16]]] }, gayaDengan({ fileDebu: 'D:\\stok\\debu.mp4' }));
  assert.equal(r.ok, false);
  assert.match(r.pesan, /track kosong/);
});

test('overlay_tanpa_file_ditolak', () => {
  assert.deepEqual(jalan('debu'), { ok: false, pesan: 'Pilih file debu di ⚙ dulu.' });
  assert.deepEqual(jalan('grain', { mode: 'overlay' }), { ok: false, pesan: 'Pilih file grain di ⚙ dulu.' });
});

test('overlay_debu', () => {
  const r = jalan('debu', {}, {}, gayaDengan({ fileDebu: 'D:\\stok\\debu.mp4' }));
  assert.deepEqual(r.langkah, [
    { op: 'sisip', id: 'o0', path: 'D:\\stok\\debu.mp4', track: 1, mulai: 10, durasi: 5, ulang: true },
    { op: 'nilai', klip: { id: 'o0' }, komponen: 'Opacity', properti: 'Opacity', nilai: 60 },
  ]);
  assert.match(r.ringkas, /atur blend mode manual/);
  const r2 = jalan('debu', {}, {}, gayaDengan({ fileDebu: 'D:\\stok\\debu.mp4', blend: { overlay: null, screen: 4 } }));
  assert.deepEqual(r2.langkah[2], { op: 'nilai', klip: { id: 'o0' }, komponen: 'Opacity', properti: 'Blend Mode', nilai: 4 });
  assert.doesNotMatch(r2.ringkas, /blend mode manual/);
});

test('grain_mode_overlay', () => {
  const r = jalan('grain', { mode: 'overlay' }, {}, gayaDengan({ fileGrain: 'D:\\stok\\grain.mp4', blend: { overlay: 7, screen: null } }));
  assert.equal(r.langkah[0].path, 'D:\\stok\\grain.mp4');
  assert.equal(r.langkah[1].nilai, 20);
  assert.equal(r.langkah[2].nilai, 7);
});

test('overlay_banyak_klip_tidak_bertabrakan', () => {
  const gaya = gayaDengan({ fileDebu: 'D:\\stok\\debu.mp4' });
  const r = jalan('debu', {}, {
    pilih: [
      { track: 0, mulai: 10, akhir: 15, inPoint: 0, nama: 'a', diam: false },
      { track: 0, mulai: 15, akhir: 20, inPoint: 0, nama: 'b', diam: false },
      { track: 1, mulai: 12, akhir: 14, inPoint: 0, nama: 'c', diam: false },
    ],
    tracks: [[[10, 15], [15, 20]], [[12, 14]], [], []],
  }, gaya);
  const sisip = r.langkah.filter((l) => l.op === 'sisip');
  assert.deepEqual(sisip.map((s) => [s.id, s.track]), [['o0', 2], ['o1', 1], ['o2', 3]]);
});

test('teks_dramatis', () => {
  const r = jalan('teks-dramatis', { teks: 'Halo' }, { pilih: [] }, null, { pngTeks: 'QUJD', cap: '20261216-1' });
  assert.equal(r.ok, true);
  const path = MEDIA + 'teks-20261216-1.png';
  assert.deepEqual(r.langkah, [
    { op: 'tulisPng', path, base64: 'QUJD' },
    { op: 'sisip', id: 't0', path, track: 2, mulai: 12, durasi: 4 },
    { op: 'kunci', klip: { id: 't0' }, komponen: 'Opacity', properti: 'Opacity', kunci: [[0, 0], [0.5, 100]] },
    { op: 'kunci', klip: { id: 't0' }, komponen: 'Motion', properti: 'Scale', kunci: [[0, 100], [4, 103]] },
  ]);
});

test('teks_durasi_dari_gaya', () => {
  const gaya = gayaDengan({ durasi: { dramatis: 6, bab: 3, freeze: 3 } });
  const r = jalan('teks-dramatis', { teks: 'Halo' }, {}, gaya, { pngTeks: 'QUJD', cap: 'c' });
  assert.equal(r.langkah[1].durasi, 6);
  assert.equal(jalan('teks-dramatis', { teks: 'Halo', detik: 2 }, {}, gaya, { pngTeks: 'QUJD', cap: 'c' }).langkah[1].durasi, 2);
});

test('teks_kosong_ditolak', () => {
  const r = jalan('teks-dramatis', { teks: '   ' }, {}, null, { pngTeks: 'QUJD', cap: 'c' });
  assert.equal(r.ok, false);
  assert.match(r.pesan, /isi teks/i);
});

test('tanpa_folder_proyek_ditolak', () => {
  assert.deepEqual(
    jalan('teks-dramatis', { teks: 'Halo' }, { folderProyek: null }, null, { pngTeks: 'QUJD', cap: 'c' }),
    { ok: false, pesan: 'Simpan proyek dulu (File › Save).' },
  );
});

test('teks_tanpa_track_kosong_ditolak', () => {
  const r = jalan('teks-dramatis', { teks: 'Halo' }, { tracks: [[[0, 20]], [[0, 20]]] }, null, { pngTeks: 'QUJD', cap: 'c' });
  assert.equal(r.ok, false);
  assert.match(r.pesan, /track kosong/);
});

test('kartu_bab_dengan_debu', () => {
  const gaya = gayaDengan({ fileDebu: 'D:\\stok\\debu.mp4' });
  const r = jalan('kartu-bab', { judul: 'Topeng' }, {}, gaya, { pngTeks: 'QUJD', cap: 'c' });
  const sisip = r.langkah.filter((l) => l.op === 'sisip');
  assert.deepEqual(sisip, [
    { op: 'sisip', id: 't0', path: MEDIA + 'bab-c.png', track: 1, mulai: 12, durasi: 3 },
    { op: 'sisip', id: 'd0', path: 'D:\\stok\\debu.mp4', track: 2, mulai: 12, durasi: 3, ulang: true },
  ]);
  assert.ok(r.langkah.some((l) => l.klip && l.klip.id === 'd0' && l.properti === 'Opacity' && l.nilai === 60));
  assert.ok(r.langkah.some((l) => l.klip && l.klip.id === 't0' && l.op === 'kunci' && l.komponen === 'Opacity'));
});

test('kartu_bab_tanpa_track_kedua_debu_dilewati', () => {
  const gaya = gayaDengan({ fileDebu: 'D:\\stok\\debu.mp4' });
  const r = jalan('kartu-bab', { judul: 'Topeng' }, { tracks: [[[10, 15]], [], [[0, 100]]] }, gaya, { pngTeks: 'QUJD', cap: 'c' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.langkah.filter((l) => l.op === 'sisip').map((s) => s.track), [1]);
  assert.match(r.ringkas, /debu dilewati/);
});

test('kartu_bab_judul_kosong_ditolak', () => {
  assert.equal(jalan('kartu-bab', { judul: '' }, {}, null, { pngTeks: 'QUJD', cap: 'c' }).ok, false);
});

test('freeze_nama', () => {
  const r = jalan('freeze-nama', { nama: 'Victor' }, {}, null, { pngNama: 'TkFN', cap: 'c1' });
  assert.equal(r.ok, true);
  const freeze = MEDIA + 'freeze-c1.png';
  const nama = MEDIA + 'nama-c1.png';
  assert.deepEqual(r.langkah, [
    { op: 'eksporFrame', detik: 12, path: freeze },
    { op: 'sisip', id: 'f0', path: freeze, track: 0, mulai: 12, durasi: 3 },
    { op: 'tulisPng', path: nama, base64: 'TkFN' },
    { op: 'sisip', id: 'n0', path: nama, track: 1, mulai: 12, durasi: 3 },
    { op: 'kunci', klip: { id: 'n0' }, komponen: 'Opacity', properti: 'Opacity', kunci: [[0, 0], [0.5, 100]] },
  ]);
});

test('freeze_dipotong_di_akhir_klip', () => {
  const r = jalan('freeze-nama', { nama: 'Victor' }, { seq: SEQ(13.5) }, null, { pngNama: 'TkFN', cap: 'c' });
  assert.equal(r.langkah[1].durasi, 1.5);
});

test('freeze_ditolak', () => {
  assert.match(jalan('freeze-nama', { nama: '' }, {}, null, { pngNama: 'TkFN', cap: 'c' }).pesan, /nama/i);
  assert.match(jalan('freeze-nama', { nama: 'V' }, { seq: SEQ(20) }, null, { pngNama: 'TkFN', cap: 'c' }).pesan, /playhead/i);
  assert.match(jalan('freeze-nama', { nama: 'V' }, { tracks: [[[10, 15]], [[0, 20]]] }, null, { pngNama: 'TkFN', cap: 'c' }).pesan, /track kosong/);
});
