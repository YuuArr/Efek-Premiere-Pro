'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buatPremiere, muatHost } = require('./fakes/premiere.js');

// Satu klip V1 [10,15) inPoint 2, audio tertaut di A1, V2-V3 kosong, 24 fps.
function siapkan(ubah) {
  const p = buatPremiere(Object.assign({
    playhead: 12,
    video: [[{ mulai: 10, akhir: 15, inPoint: 2, nodeId: 'x' }], [], []],
    audio: [[{ mulai: 10, akhir: 15, nodeId: 'x' }, { mulai: 20, akhir: 25, nodeId: 'y' }]],
  }, ubah));
  const ctx = muatHost(p);
  const jalankan = (langkah) => JSON.parse(ctx.KE.jalankan(JSON.parse(JSON.stringify(langkah))));
  return { p, ctx, jalankan };
}
const REF = { track: 0, mulai: 10 };
const panggilan = (p, nama) => p.log.filter((l) => l[0] === nama);
const komp = (klip, nama) => Array.from(klip.components).find((c) => c.displayName === nama);
const prop = (klip, k, nama, urutan) => Array.from(komp(klip, k).properties).filter((x) => x.displayName === nama)[urutan || 0];

test('kosong_ok', () => {
  const { jalankan } = siapkan();
  assert.deepEqual(jalankan([]), { ok: true, pesan: '', undo: 0, ids: {} });
});

test('efek_tidak_ditambah_dua_kali', () => {
  const { p, jalankan } = siapkan();
  const r = jalankan([{ op: 'efek', klip: REF, nama: 'Noise' }, { op: 'efek', klip: REF, nama: 'Noise' }]);
  assert.equal(r.ok, true);
  assert.equal(panggilan(p, 'addVideoEffect').length, 1);
  assert.equal(r.undo, 1);
});

test('efek_tidak_dikenal_gagal', () => {
  const { jalankan } = siapkan();
  const r = jalankan([{ op: 'efek', klip: REF, nama: 'Efek Aneh' }]);
  assert.equal(r.ok, false);
  assert.equal(r.gagalDi, 0);
  assert.match(r.pesan, /Efek Aneh/);
});

test('nilai_statis', () => {
  const { p, jalankan } = siapkan();
  const r = jalankan([{ op: 'nilai', klip: REF, komponen: 'Motion', properti: 'Anchor Point', nilai: [0.8, 0.3] }]);
  assert.equal(r.ok, true);
  assert.deepEqual(prop(p.video[0].clips[0], 'Motion', 'Anchor Point').nilai, [0.8, 0.3]);
  assert.equal(r.undo, 1);
});

test('kunci_lama_dibersihkan', () => {
  const { p, jalankan } = siapkan();
  const skala = prop(p.video[0].clips[0], 'Motion', 'Scale');
  skala.varying = true;
  skala.keys = [[3, 50]];
  p.log.length = 0;
  jalankan([{ op: 'kunci', klip: REF, komponen: 'Motion', properti: 'Scale', kunci: [[0, 100], [5, 104]] }]);
  const urutan = p.log.map((l) => l[0] + (l[0] === 'setTimeVarying' ? `:${l[2]}` : ''));
  assert.deepEqual(urutan, ['setTimeVarying:false', 'setTimeVarying:true', 'addKey', 'setValueAtKey', 'addKey', 'setValueAtKey']);
  assert.deepEqual(skala.keys.filter((k) => k[1] !== undefined), [[2, 100], [7, 104]]);
});

test('keyframe_ditambah_inpoint', () => {
  const { p, jalankan } = siapkan();
  jalankan([{ op: 'kunci', klip: REF, komponen: 'Motion', properti: 'Scale', kunci: [[0, 100], [5, 104]] }]);
  assert.deepEqual(panggilan(p, 'addKey').map((l) => l[2]), [2, 7]);
});

test('urutan_properti', () => {
  const { p, jalankan } = siapkan();
  const klip = p.video[0].clips[0];
  const motion = komp(klip, 'Motion');
  motion.properties.push(Object.assign({}, motion.properties[1], { displayName: 'Scale', nilai: 0, setValue(v) { this.nilai = v; } }));
  motion.properties.numItems = motion.properties.length;
  jalankan([{ op: 'nilai', klip: REF, komponen: 'Motion', properti: 'Scale', urutan: 1, nilai: 77 }]);
  assert.equal(prop(klip, 'Motion', 'Scale', 1).nilai, 77);
  assert.notEqual(prop(klip, 'Motion', 'Scale', 0).nilai, 77);
});

test('properti_tidak_ada_gagal', () => {
  const { jalankan } = siapkan();
  const r = jalankan([{ op: 'nilai', klip: REF, komponen: 'Lumetri Color', properti: 'Saturation', nilai: 70 }]);
  assert.equal(r.ok, false);
  assert.match(r.pesan, /Lumetri Color/);
});

test('ref_klip_toleransi', () => {
  const { jalankan } = siapkan();
  assert.equal(jalankan([{ op: 'nilai', klip: { track: 0, mulai: 10.01 }, komponen: 'Motion', properti: 'Scale', nilai: 110 }]).ok, true);
});

test('klip_tidak_ditemukan', () => {
  const { jalankan } = siapkan();
  const r = jalankan([{ op: 'nilai', klip: { track: 0, mulai: 3 }, komponen: 'Motion', properti: 'Scale', nilai: 110 }]);
  assert.equal(r.ok, false);
  assert.equal(r.gagalDi, 0);
  assert.match(r.pesan, /tidak ditemukan/);
});

test('qe_lewati_empty', () => {
  const { p, jalankan } = siapkan({ video: [[{ mulai: 2, akhir: 4 }, { mulai: 6, akhir: 8 }]] });
  jalankan([{ op: 'kecepatan', klip: { track: 0, mulai: 6 }, faktor: 0.8 }]);
  assert.deepEqual(panggilan(p, 'setSpeed'), [['setSpeed', 6, 0.8, '', false, false, false]]);
});

test('transisi', () => {
  const { p, jalankan } = siapkan();
  const r = jalankan([{ op: 'transisi', klip: REF, nama: 'Cross Dissolve', diAwal: true, durasiTC: '00:00:00:12' }]);
  assert.equal(r.ok, true);
  assert.deepEqual(panggilan(p, 'addTransition'), [['addTransition', 'Cross Dissolve', true, '00:00:00:12', '00:00:00:00', 0.5, false, true, 10]]);
  assert.equal(jalankan([{ op: 'transisi', klip: REF, nama: 'Wipe Aneh', diAwal: true, durasiTC: '00:00:00:12' }]).ok, false);
});

test('bisukan_hanya_audio_tertaut', () => {
  const { p, jalankan } = siapkan();
  const r = jalankan([{ op: 'bisukan', klip: REF }]);
  assert.equal(r.ok, true);
  assert.equal(prop(p.audio[0].clips[0], 'Volume', 'Level').nilai, 0);
  assert.notEqual(panggilan(p, 'setValue').length, 0);
  assert.equal(panggilan(p, 'setValue').length, 1);
});

test('bisukan_tanpa_audio_gagal', () => {
  const { jalankan } = siapkan({ audio: [[]] });
  const r = jalankan([{ op: 'bisukan', klip: REF }]);
  assert.equal(r.ok, false);
  assert.match(r.pesan, /audio/);
});

test('tulis_png_biner', () => {
  const { p, jalankan } = siapkan();
  const path = 'D:\\Ada Tapinya\\KetikEfek_media\\teks-c.png';
  const r = jalankan([{ op: 'tulisPng', path, base64: 'iVBORw0KGgo=' }]);
  assert.equal(r.ok, true);
  const f = p.disk.get(path);
  assert.equal(f.encoding, 'BINARY');
  assert.deepEqual([...f.data].map((c) => c.charCodeAt(0)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.deepEqual(panggilan(p, 'buatFolder'), [['buatFolder', 'D:\\Ada Tapinya\\KetikEfek_media']]);
});

test('tulis_png_gagal_dibuka', () => {
  const { jalankan } = siapkan();
  assert.equal(jalankan([{ op: 'tulisPng', path: 'D:\\TERKUNCI\\a.png', base64: 'QQ==' }]).ok, false);
});

test('ekspor_frame', () => {
  const { p, jalankan } = siapkan();
  const r = jalankan([{ op: 'eksporFrame', detik: 12, path: 'D:\\Ada Tapinya\\KetikEfek_media\\freeze-c.png' }]);
  assert.equal(r.ok, true);
  assert.deepEqual(panggilan(p, 'exportFramePNG'), [['exportFramePNG', '00:00:12:00', 'D:\\Ada Tapinya\\KetikEfek_media\\freeze-c']]);
});

test('sisip_still_lalu_pakai_id', () => {
  const path = 'D:\\Ada Tapinya\\KetikEfek_media\\teks-c.png';
  const { p, jalankan } = siapkan({ file: [path] });
  const r = jalankan([
    { op: 'sisip', id: 't0', path, track: 2, mulai: 12, durasi: 4 },
    { op: 'nilai', klip: { id: 't0' }, komponen: 'Opacity', properti: 'Opacity', nilai: 50 },
  ]);
  assert.equal(r.ok, true, r.pesan);
  assert.deepEqual(r.ids, { t0: [{ track: 2, mulai: 12 }] });
  const baru = p.video[2].clips[0];
  assert.equal(baru.end.seconds, 16);
  assert.equal(prop(baru, 'Opacity', 'Opacity').nilai, 50);
  assert.deepEqual(panggilan(p, 'createBin'), [['createBin', 'Ketik Efek']]);
});

test('sisip_impor_sekali_saja', () => {
  const path = 'D:\\stok\\debu.mp4';
  const { p, jalankan } = siapkan({ file: [path], media: { [path]: 10 } });
  jalankan([{ op: 'sisip', id: 'o0', path, track: 1, mulai: 0, durasi: 3, ulang: true }]);
  jalankan([{ op: 'sisip', id: 'o0', path, track: 2, mulai: 0, durasi: 3, ulang: true }]);
  assert.equal(panggilan(p, 'importFiles').length, 1);
  assert.equal(panggilan(p, 'createBin').length, 1);
});

test('sisip_ulang_menutup_durasi', () => {
  const path = 'D:\\stok\\debu.mp4';
  const { p, jalankan } = siapkan({ file: [path], media: { [path]: 2 } });
  const r = jalankan([
    { op: 'sisip', id: 'o0', path, track: 1, mulai: 10, durasi: 5, ulang: true },
    { op: 'nilai', klip: { id: 'o0' }, komponen: 'Opacity', properti: 'Opacity', nilai: 60 },
  ]);
  assert.equal(r.ok, true, r.pesan);
  assert.deepEqual(p.video[1].clips.map((c) => [c.start.seconds, c.end.seconds]), [[10, 12], [12, 14], [14, 15]]);
  assert.deepEqual(r.ids.o0.length, 3);
  assert.ok(p.video[1].clips.every((c) => prop(c, 'Opacity', 'Opacity').nilai === 60));
  const pi = p.app.project.rootItem.children[0].children[0];
  assert.equal(pi.keluar, 2, 'out point media dikembalikan');
});

test('sisip_file_tidak_ada_gagal', () => {
  const { jalankan } = siapkan();
  const r = jalankan([{ op: 'sisip', id: 'o0', path: 'D:\\tidak\\ada.mp4', track: 1, mulai: 0, durasi: 3, ulang: true }]);
  assert.equal(r.ok, false);
  assert.match(r.pesan, /ada\.mp4/);
});

test('berhenti_di_galat_dan_hitung_undo', () => {
  const { p, jalankan } = siapkan();
  const r = jalankan([
    { op: 'efek', klip: REF, nama: 'Noise' },
    { op: 'nilai', klip: REF, komponen: 'Noise', properti: 'Amount of Noise', nilai: 6 },
    { op: 'nilai', klip: { track: 0, mulai: 99 }, komponen: 'Motion', properti: 'Scale', nilai: 1 },
    { op: 'efek', klip: REF, nama: 'Gaussian Blur' },
  ]);
  assert.equal(r.ok, false);
  assert.equal(r.gagalDi, 2);
  assert.equal(r.undo, 2);
  assert.match(r.pesan, /^Langkah 3 \(nilai\) gagal: /);
  assert.equal(panggilan(p, 'addVideoEffect').length, 1);
});

test('op_tidak_dikenal', () => {
  const { jalankan } = siapkan();
  assert.match(jalankan([{ op: 'hapusSemua' }]).pesan, /hapusSemua/);
  for (const op of ['constructor', 'jalankan', 'cariKlip', 'toString']) {
    assert.match(jalankan([{ op }]).pesan, /langkah tidak dikenal/, op);
  }
});
