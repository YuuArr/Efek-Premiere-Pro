'use strict';
// Objek Premiere palsu (DOM + QE) untuk menjalankan host/*.jsx di Node lewat vm.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const HOST = path.join(__dirname, '..', '..', 'host');
const TICKS = 254016000000;

const waktu = (detik) => ({ seconds: detik, ticks: String(Math.round(detik * TICKS)) });

// Koleksi gaya ExtendScript: akses [i] + numItems / numTracks.
function koleksi(isi, namaJumlah) {
  const k = isi.slice();
  k[namaJumlah || 'numItems'] = isi.length;
  return k;
}

function buatKlip(o) {
  return {
    name: o.nama || 'klip.mp4',
    mediaType: o.mediaType || 'Video',
    start: waktu(o.mulai),
    end: waktu(o.akhir),
    inPoint: waktu(o.inPoint || 0),
    outPoint: waktu((o.inPoint || 0) + o.akhir - o.mulai),
    projectItem: { name: o.nama || 'klip.mp4', nodeId: o.nodeId || 'n1', getMediaPath: () => o.media || 'D:\\media\\klip.mp4' },
    components: koleksi(o.komponen || []),
  };
}

// opsi: {lebar, tinggi, timebase, playhead, path, video: [[klipOpsi...]...], audio: [[...]], pilih: [[jenis, track, indeks]]}
function buatPremiere(opsi) {
  const o = Object.assign({ lebar: 1080, tinggi: 1920, timebase: '10584000000', playhead: 0, path: '\\\\?\\D:\\Ada Tapinya\\Untitled.prproj', video: [[]], audio: [[]], pilih: [], sekuens: true }, opsi);
  const video = o.video.map((t) => ({ clips: koleksi(t.map(buatKlip)) }));
  const audio = o.audio.map((t) => ({ clips: koleksi(t.map((k) => buatKlip(Object.assign({ mediaType: 'Audio' }, k)))) }));
  const pilihan = o.pilih.map(([jenis, t, i]) => (jenis === 'v' ? video : audio)[t].clips[i]);
  const seq = o.sekuens ? {
    name: 'seq',
    timebase: o.timebase,
    frameSizeHorizontal: o.lebar,
    frameSizeVertical: o.tinggi,
    videoTracks: koleksi(video, 'numTracks'),
    audioTracks: koleksi(audio, 'numTracks'),
    getPlayerPosition: () => waktu(o.playhead),
    getSelection: () => pilihan,
  } : null;
  const app = { version: '13.1.5', project: { path: o.path, activeSequence: seq }, enableQE: () => true };
  return { app, seq, video, audio };
}

class File {
  constructor(p) { this.fsName = String(p); }
  get parent() { return { fsName: path.win32.dirname(this.fsName.replace(/\//g, '\\')) }; }
}

// Muat host ke konteks vm baru. $.evalFile membaca file host lain ke konteks yang sama.
function muatHost(premiere) {
  const ctx = vm.createContext({ app: premiere.app, qe: premiere.qe, File, Folder: File });
  ctx.$ = {
    fileName: path.join(HOST, 'ketikefek.jsx'),
    evalFile: (p) => vm.runInContext(fs.readFileSync(path.join(HOST, path.basename(String(p).replace(/\\/g, '/'))), 'utf8'), ctx),
  };
  vm.runInContext(fs.readFileSync(path.join(HOST, 'ketikefek.jsx'), 'utf8'), ctx);
  return ctx;
}

module.exports = { buatPremiere, buatKlip, koleksi, waktu, muatHost, File };
