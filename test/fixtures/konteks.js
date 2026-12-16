'use strict';
// Konteks standar: sekuens vertikal 1080x1920 @24 fps, satu klip di V1 [10,15) dengan inPoint 2.
function buatKonteks(ubah) {
  const dasar = {
    ok: true,
    seq: { lebar: 1080, tinggi: 1920, fps: 24, playhead: 12 },
    folderProyek: 'D:\\Ada Tapinya',
    pilih: [{ track: 0, mulai: 10, akhir: 15, inPoint: 2, nama: 'a.mp4', diam: false }],
    tracks: [[[10, 15]], [], []],
  };
  return Object.assign(dasar, ubah || {});
}

module.exports = { buatKonteks };
