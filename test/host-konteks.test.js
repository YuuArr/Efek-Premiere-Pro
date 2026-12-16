'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buatPremiere, muatHost } = require('./fakes/premiere.js');

const konteks = (opsi) => JSON.parse(muatHost(buatPremiere(opsi)).KE.konteks());

test('konteks_dasar', () => {
  const k = konteks({
    playhead: 12,
    video: [[{ mulai: 0, akhir: 10 }, { mulai: 10, akhir: 15, inPoint: 2, nama: 'a.mp4' }], [], []],
    audio: [[{ mulai: 10, akhir: 15 }]],
    pilih: [['v', 0, 1], ['a', 0, 0]],
  });
  assert.equal(k.ok, true);
  assert.deepEqual(k.seq, { lebar: 1080, tinggi: 1920, fps: 24, playhead: 12 });
  assert.equal(k.folderProyek, 'D:\\Ada Tapinya');
  assert.deepEqual(k.pilih, [{ track: 0, mulai: 10, akhir: 15, inPoint: 2, nama: 'a.mp4', diam: false }]);
  assert.deepEqual(k.tracks, [[[0, 10], [10, 15]], [], []]);
});

test('konteks_klip_di_track_atas_dan_gambar_diam', () => {
  const k = konteks({
    video: [[{ mulai: 0, akhir: 5 }], [{ mulai: 0, akhir: 5, nama: 'panel.PNG', media: 'D:\\komik\\panel.PNG' }]],
    pilih: [['v', 1, 0]],
  });
  assert.deepEqual(k.pilih, [{ track: 1, mulai: 0, akhir: 5, inPoint: 0, nama: 'panel.PNG', diam: true }]);
});

test('konteks_fps_pecahan', () => {
  assert.equal(konteks({ timebase: '8475667200' }).seq.fps, 29.97);
});

test('konteks_tanpa_proyek', () => {
  assert.equal(konteks({ path: '' }).folderProyek, null);
});

test('konteks_tanpa_sekuens', () => {
  assert.deepEqual(konteks({ sekuens: false }), { ok: false, pesan: 'Buka sekuens dulu.' });
});

test('konteks_galat_tertangkap', () => {
  const p = buatPremiere({});
  p.seq.getPlayerPosition = () => { throw new Error('rusak'); };
  const k = JSON.parse(muatHost(p).KE.konteks());
  assert.equal(k.ok, false);
  assert.match(k.pesan, /rusak/);
});
