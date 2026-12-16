'use strict';
// Objek Premiere palsu (DOM + QE + File/Folder) untuk menjalankan host/*.jsx di Node lewat vm.
// Setiap panggilan yang mengubah proyek dicatat di premiere.log supaya tes bisa memeriksanya.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const HOST = path.join(__dirname, '..', '..', 'host');
const TICKS = 254016000000;

const waktu = (detik) => ({ seconds: detik, ticks: String(Math.round(detik * TICKS)) });

// Koleksi gaya ExtendScript: akses [i] + numItems / numTracks.
function koleksi(isi, namaJumlah) {
  const k = isi.slice();
  k.namaJumlah = namaJumlah || 'numItems';
  k[k.namaJumlah] = isi.length;
  return k;
}
function tambah(kol, x) {
  kol.push(x);
  kol[kol.namaJumlah] = kol.length;
}

function buatProp(nama, log, nilai) {
  return {
    displayName: nama,
    nilai: nilai === undefined ? 0 : nilai,
    varying: false,
    keys: [],
    getValue() { return this.nilai; },
    setValue(v) { log.push(['setValue', nama, v]); this.nilai = v; },
    isTimeVarying() { return this.varying; },
    setTimeVarying(b) { log.push(['setTimeVarying', nama, b]); this.varying = b; if (!b) this.keys = []; },
    addKey(t) { log.push(['addKey', nama, t]); this.keys.push([t, undefined]); },
    setValueAtKey(t, v) { log.push(['setValueAtKey', nama, t, v]); this.keys.push([t, v]); },
  };
}

const PROPS = {
  Opacity: ['Opacity', 'Blend Mode'],
  Motion: ['Position', 'Scale', 'Scale Width', '', 'Rotation', 'Anchor Point', 'Anti-flicker Filter'],
  Volume: ['Bypass', 'Level'],
  Noise: ['Amount of Noise', 'Noise Type', 'Clipping'],
  'Gaussian Blur': ['Blurriness', 'Blur Dimensions', 'Repeat Edge Pixels'],
  'Lumetri Color': ['Temperature', 'Tint', 'Exposure', 'Contrast', 'Saturation', 'Amount'],
};

function buatKomponen(nama, log) {
  return { displayName: nama, matchName: nama, properties: koleksi((PROPS[nama] || []).map((p) => buatProp(p, log))) };
}

function buatProjectItem(mediaPath, durasi, nodeId) {
  return {
    name: path.win32.basename(mediaPath),
    nodeId: nodeId || `n-${mediaPath}`,
    type: 1,
    masuk: 0,
    keluar: durasi,
    getMediaPath() { return mediaPath; },
    getInPoint() { return waktu(this.masuk); },
    getOutPoint() { return waktu(this.keluar); },
    setOutPoint(s) { this.keluar = s; },
  };
}

function buatKlip(o, log) {
  const media = o.media || 'D:\\media\\klip.mp4';
  const dasar = o.mediaType === 'Audio' ? ['Volume'] : ['Opacity', 'Motion'];
  return {
    name: o.nama || path.win32.basename(media),
    mediaType: o.mediaType || 'Video',
    start: waktu(o.mulai),
    end: waktu(o.akhir),
    inPoint: waktu(o.inPoint || 0),
    outPoint: waktu((o.inPoint || 0) + o.akhir - o.mulai),
    projectItem: o.projectItem || buatProjectItem(media, 100, o.nodeId || 'n1'),
    components: koleksi(dasar.concat(o.komponen || []).map((k) => buatKomponen(k, log || []))),
  };
}

const EFEK_DIKENAL = ['Lumetri Color', 'Noise', 'Gaussian Blur', 'Transform'];
const TRANSISI_DIKENAL = ['Cross Dissolve', 'Dip to Black', 'Dip to White'];

// opsi: {lebar, tinggi, timebase, playhead, path, video: [[klipOpsi...]...], audio: [[...]], pilih: [[jenis, track, indeks]],
//        media: {path: durasiDetik}, file: [path yang sudah ada di disk]}
function buatPremiere(opsi) {
  const o = Object.assign({
    lebar: 1080, tinggi: 1920, timebase: '10584000000', playhead: 0,
    path: '\\\\?\\D:\\Ada Tapinya\\Untitled.prproj', video: [[]], audio: [[]], pilih: [], sekuens: true, media: {}, file: [],
  }, opsi);
  const log = [];
  const disk = new Map(o.file.map((p) => [p, { data: '', encoding: 'UTF-8' }]));
  const folder = new Set();
  const video = o.video.map((t) => ({ clips: koleksi(t.map((k) => buatKlip(k, log))) }));
  const audio = o.audio.map((t) => ({ clips: koleksi(t.map((k) => buatKlip(Object.assign({ mediaType: 'Audio' }, k), log))) }));
  const pilihan = o.pilih.map(([jenis, t, i]) => (jenis === 'v' ? video : audio)[t].clips[i]);

  for (const track of video) {
    track.overwriteClip = function (pi, detik) {
      log.push(['overwriteClip', video.indexOf(this), pi.getMediaPath(), detik]);
      const lama = pi.keluar - pi.masuk;
      const klip = buatKlip({ mulai: detik, akhir: detik + lama, media: pi.getMediaPath(), projectItem: pi }, log);
      const sisa = Array.from(this.clips).filter((c) => !(c.start.seconds < detik + lama && c.end.seconds > detik));
      sisa.push(klip);
      sisa.sort((a, b) => a.start.seconds - b.start.seconds);
      this.clips = koleksi(sisa);
      return true;
    };
  }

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

  const root = {
    name: 'root',
    type: 3,
    children: koleksi([]),
    createBin(nama) {
      log.push(['createBin', nama]);
      const bin = { name: nama, type: 2, children: koleksi([]) };
      tambah(this.children, bin);
      return bin;
    },
  };

  const app = {
    version: '13.1.5',
    project: {
      path: o.path,
      activeSequence: seq,
      rootItem: root,
      importFiles(paths, suppress, bin) {
        log.push(['importFiles', paths.slice(), bin.name]);
        for (const p of paths) {
          if (!disk.has(p)) continue;
          const still = /\.(png|jpe?g)$/i.test(p);
          tambah(bin.children, buatProjectItem(p, still ? 5 : (o.media[p] || 10)));
        }
        return true;
      },
    },
    enableQE: () => true,
  };

  function qeItem(klip) {
    return {
      type: 'Clip',
      name: klip.name,
      klip,
      addVideoEffect(efek) {
        log.push(['addVideoEffect', efek.nama]);
        tambah(klip.components, buatKomponen(efek.nama, log));
      },
      addTransition(tr, diAwal, durasi, offset, align, satuSisi, keVideo) {
        log.push(['addTransition', tr.nama, diAwal, durasi, offset, align, satuSisi, keVideo, klip.start.seconds]);
      },
      setSpeed(...arg) { log.push(['setSpeed', klip.start.seconds].concat(arg)); },
    };
  }

  const qeSeq = {
    getVideoTrackAt(t) {
      const items = [];
      let posisi = 0;
      for (const c of video[t].clips) {
        if (c.start.seconds > posisi + 1e-9) items.push({ type: 'Empty', name: '' });
        items.push(qeItem(c));
        posisi = c.end.seconds;
      }
      return { numItems: items.length, getItemAt: (i) => items[i] };
    },
    exportFramePNG(tc, p) {
      log.push(['exportFramePNG', tc, p]);
      disk.set(`${p}.png`, { data: 'png', encoding: 'BINARY' });
    },
  };

  const qe = {
    project: {
      getVideoEffectByName: (n) => (EFEK_DIKENAL.includes(n) ? { nama: n } : null),
      getVideoTransitionByName: (n) => (TRANSISI_DIKENAL.includes(n) ? { nama: n } : null),
      getActiveSequence: () => qeSeq,
    },
  };

  class File {
    constructor(p) { this.fsName = String(p); this.encoding = 'UTF-8'; }
    get parent() { return new Folder(path.win32.dirname(this.fsName.replace(/\//g, '\\'))); }
    get exists() { return disk.has(this.fsName); }
    open(mode) { this.mode = mode; return !this.fsName.includes('TERKUNCI'); }
    write(s) { disk.set(this.fsName, { data: s, encoding: this.encoding }); log.push(['tulisFile', this.fsName, this.encoding]); return true; }
    close() { return true; }
  }
  class Folder {
    constructor(p) { this.fsName = String(p); }
    get exists() { return folder.has(this.fsName); }
    create() { log.push(['buatFolder', this.fsName]); folder.add(this.fsName); return true; }
  }

  return { app, qe, seq, video, audio, log, disk, File, Folder };
}

// Muat host ke konteks vm baru. $.evalFile membaca file host lain ke konteks yang sama.
// opsi.fileName meniru $.fileName (di CEP bisa kosong/salah); opsi.global = variabel global tambahan.
function muatHost(premiere, opsi = {}) {
  const ctx = vm.createContext({
    app: premiere.app,
    qe: premiere.qe,
    File: premiere.File,
    Folder: premiere.Folder,
    ProjectItemType: { CLIP: 1, BIN: 2, ROOT: 3, FILE: 4 },
    ...(opsi.global || {}),
  });
  ctx.$ = {
    fileName: 'fileName' in opsi ? opsi.fileName : path.join(HOST, 'ketikefek.jsx'),
    evalFile: (p) => {
      // ExtendScript: definisi di file yang di-evalFile dari DALAM fungsi menjadi lokal fungsi itu.
      // Fake menolak pemanggilan seperti itu supaya kesalahan ini tertangkap di tes.
      if (!dipanggilDariTingkatAtas()) throw new Error('fake: $.evalFile dipanggil dari dalam fungsi (definisi jadi lokal)');
      const nyata = String(p).replace(/\\/g, '/');
      if (!fs.existsSync(nyata)) throw new Error(`File or folder does not exist: ${p}`);
      return vm.runInContext(fs.readFileSync(nyata, 'utf8'), ctx, { filename: `jsx:${path.basename(nyata)}` });
    },
  };
  vm.runInContext(fs.readFileSync(path.join(HOST, 'ketikefek.jsx'), 'utf8'), ctx, { filename: 'jsx:ketikefek.jsx' });
  return ctx;
}

// Frame pemanggil evalFile harus kode tingkat atas file jsx: "at jsx:..." tanpa nama fungsi,
// dan frame berikutnya bukan kode jsx (artinya tidak ada fungsi jsx yang membungkus).
function dipanggilDariTingkatAtas() {
  const batas = Error.stackTraceLimit;
  Error.stackTraceLimit = 50;
  const frame = new Error().stack.split('\n').slice(1);
  Error.stackTraceLimit = batas;
  const i = frame.findIndex((f) => f.includes('jsx:'));
  return i >= 0 && /^\s*at jsx:/.test(frame[i]) && !(frame[i + 1] || '').includes('jsx:');
}

// Jalankan skrip seperti evalScript dari panel (tingkat atas, konteks global host).
function jalankanDiHost(ctx, skrip) {
  return vm.runInContext(skrip, ctx, { filename: 'jsx:panel' });
}

module.exports = { buatPremiere, buatKlip, koleksi, waktu, muatHost, jalankanDiHost };
