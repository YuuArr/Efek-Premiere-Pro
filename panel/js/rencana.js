// Rencana: efek + nilai + konteks Premiere -> daftar langkah JSON yang dijalankan host.
// Murni (tanpa DOM/Premiere) supaya bisa diuji di Node.
(function (root, buat) {
  'use strict';
  const ambil = (nama) => (typeof module === 'object' && module.exports ? require(`./${nama}.js`) : root.KE[nama]);
  const modul = buat(ambil('katalog'), ambil('waktu'));
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.rencana = modul;
  }
})(this, function (katalog, waktu) {
  'use strict';

  // Nama komponen/properti Premiere (UI bahasa Inggris). Yang ditandai [uji] dipastikan di uji manual.
  const PROP = {
    motion: 'Motion',
    posisi: 'Position',
    skala: 'Scale',
    jangkar: 'Anchor Point',
    noise: { komponen: 'Noise', properti: 'Amount of Noise' }, // [uji]
    blur: { komponen: 'Gaussian Blur', properti: 'Blurriness' }, // [uji]
    lumetri: {
      komponen: 'Lumetri Color',
      suhu: { properti: 'Temperature', urutan: 0 }, // [uji]
      eksposur: { properti: 'Exposure', urutan: 0 }, // [uji]
      kontras: { properti: 'Contrast', urutan: 0 }, // [uji]
      saturasi: { properti: 'Saturation', urutan: 0 }, // [uji]
      vignette: { properti: 'Amount', urutan: 0 }, // [uji] urutan "Amount" milik Vignette
    },
  };

  const LUMETRI_NETRAL = { suhu: 0, eksposur: 0, kontras: 0, saturasi: 100, vignette: 0 };

  const PESAN = {
    tanpaKlip: 'Pilih klip video dulu di timeline.',
    playheadLuar: 'Letakkan playhead di dalam klip yang dipilih.',
    diamLambat: 'Gambar diam tidak bisa diperlambat. Pilih klip video.',
    tanpaPotongan: 'Tidak ada potongan klip dalam 1 detik dari playhead. Geser playhead ke potongan.',
    tanpaTrackOverlay: 'Tidak ada track kosong di atas klip. Tambah track video kosong dulu.',
    tanpaTrackTeks: 'Tidak ada track kosong di posisi playhead. Tambah track video kosong dulu.',
    tanpaFolder: 'Simpan proyek dulu (File › Save).',
    tanpaTeks: 'Isi teksnya dulu.',
    tanpaJudul: 'Isi judul bab dulu.',
    tanpaNama: 'Isi nama karakter dulu.',
    tanpaGambar: 'Gambar teks belum dibuat. Coba lagi.',
    freezePendek: 'Playhead terlalu dekat dengan akhir klip untuk freeze.',
  };

  const KOMP_OPACITY = 'Opacity';
  const PROP_BLEND = 'Blend Mode'; // [uji] indeks dari gaya.blend

  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const jepit = (x, min, max) => Math.min(max, Math.max(min, x));
  const ref = (klip) => (klip.id ? { id: klip.id } : { track: klip.track, mulai: klip.mulai });
  const durasi = (klip) => klip.akhir - klip.mulai;
  const gagal = (pesan) => ({ ok: false, pesan });

  // Gabung nilai pengguna dengan bawaan, lalu jepit ke rentang parameter.
  function rapikanNilai(efek, nilai) {
    const hasil = katalog.nilaiBawaan(efek);
    for (const p of efek.parameter) {
      if (!nilai || !(p.id in nilai)) continue;
      const v = nilai[p.id];
      if (p.tipe === 'angka' && typeof v === 'number' && isFinite(v)) hasil[p.id] = jepit(v, p.min, p.max);
      else if (p.tipe === 'pilihan' && p.opsi.some((o) => o.nilai === v)) hasil[p.id] = v;
      else if (p.tipe === 'titik' && Array.isArray(v) && v.length === 2) hasil[p.id] = [jepit(v[0], 0, 1), jepit(v[1], 0, 1)];
      else if (p.tipe === 'teks' && typeof v === 'string') hasil[p.id] = v;
    }
    return hasil;
  }

  // PRNG kecil dan deterministik supaya guncangan sama setiap kali diterapkan ulang.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const kunci = (klip, komponen, properti, daftar, urutan) => {
    const l = { op: 'kunci', klip: ref(klip), komponen, properti, kunci: daftar };
    if (urutan) l.urutan = urutan;
    return l;
  };
  const nilaiL = (klip, komponen, properti, nilai, urutan) => {
    const l = { op: 'nilai', klip: ref(klip), komponen, properti, nilai };
    if (urutan) l.urutan = urutan;
    return l;
  };
  const efekL = (klip, nama) => ({ op: 'efek', klip: ref(klip), nama });
  const lumetri = (klip, kunciGaya, nilai) => {
    const p = PROP.lumetri[kunciGaya];
    return nilaiL(klip, PROP.lumetri.komponen, p.properti, nilai, p.urutan);
  };

  const PERGESERAN = { kiri: [-1, 0], kanan: [1, 0], atas: [0, -1], bawah: [0, 1] };

  // Pembuat langkah per klip. Mengembalikan array langkah, atau string pesan galat.
  const PEMBUAT = {
    'zoom-pelan': (k, v) => {
      const d = durasi(k);
      const urut = v.arah === 'keluar' ? [[0, v.akhir], [d, 100]] : [[0, 100], [d, v.akhir]];
      return [kunci(k, PROP.motion, PROP.skala, urut)];
    },
    'zoom-titik': (k, v) => [
      nilaiL(k, PROP.motion, PROP.jangkar, v.titik.slice()),
      nilaiL(k, PROP.motion, PROP.posisi, v.titik.slice()),
      kunci(k, PROP.motion, PROP.skala, [[0, 100], [durasi(k), v.akhir]]),
    ],
    'ken-burns': (k, v) => {
      const d = durasi(k);
      const [ax, ay] = PERGESERAN[v.geser];
      const s = v.jarak / 200;
      const awal = [r6(0.5 - ax * s), r6(0.5 - ay * s)];
      const akhir = [r6(0.5 + ax * s), r6(0.5 + ay * s)];
      return [
        kunci(k, PROP.motion, PROP.skala, [[0, 100], [d, v.akhir]]),
        kunci(k, PROP.motion, PROP.posisi, [[0, awal], [d, akhir]]),
      ];
    },
    guncangan: (k, v, ktx) => {
      const { fps, lebar, tinggi, playhead } = ktx.seq;
      const lama = v.frame / fps;
      const t0 = Math.max(0, Math.min(playhead - k.mulai, durasi(k) - lama));
      const acak = mulberry32(Math.round(playhead * 1000));
      const daftar = [];
      for (let i = 0; i < v.frame; i++) {
        const dx = (acak() * 2 - 1) * v.amplitudo;
        const dy = (acak() * 2 - 1) * v.amplitudo;
        daftar.push([t0 + i / fps, [r6(0.5 + dx / lebar), r6(0.5 + dy / tinggi)]]);
      }
      daftar.push([t0 + lama, [0.5, 0.5]]);
      return [kunci(k, PROP.motion, PROP.posisi, daftar)];
    },
    'blur-bertahap': (k, v) => {
      const d = durasi(k);
      return [
        efekL(k, PROP.blur.komponen),
        kunci(k, PROP.blur.komponen, PROP.blur.properti, [[Math.max(0, d - v.detik), 0], [d, v.akhir]]),
      ];
    },
    grain: (k, v) => [efekL(k, PROP.noise.komponen), nilaiL(k, PROP.noise.komponen, PROP.noise.properti, v.noise)],
    'hangat-redup': (k, v, ktx, gaya) => {
      const f = v.intensitas / 100;
      const langkah = [efekL(k, PROP.lumetri.komponen)];
      for (const kg of ['suhu', 'eksposur', 'kontras', 'saturasi', 'vignette']) {
        const n = LUMETRI_NETRAL[kg];
        langkah.push(lumetri(k, kg, r6(n + (gaya.lumetri[kg] - n) * f)));
      }
      return langkah;
    },
    saturasi: (k, v) => [efekL(k, PROP.lumetri.komponen), lumetri(k, 'saturasi', v.nilai)],
    vignette: (k, v) => [efekL(k, PROP.lumetri.komponen), lumetri(k, 'vignette', v.nilai)],
    perlambat: (k, v) => [{ op: 'kecepatan', klip: ref(k), faktor: r6(v.persen / 100) }],
    bisukan: (k) => [{ op: 'bisukan', klip: ref(k) }],
  };

  // Klip yang dikenai efek: semua pilihan, atau hanya yang berisi playhead untuk efek berbasis playhead.
  function klipSasaran(efek, konteks) {
    let klip = konteks.pilih || [];
    if (!klip.length) return PESAN.tanpaKlip;
    if (efek.sasaran === 'playhead') {
      const ph = konteks.seq.playhead;
      klip = klip.filter((k) => k.mulai <= ph && ph < k.akhir);
      if (!klip.length) return PESAN.playheadLuar;
    }
    if (efek.id === 'perlambat') {
      klip = klip.filter((k) => !k.diam);
      if (!klip.length) return PESAN.diamLambat;
    }
    return klip;
  }

  // ---- Bantuan untuk efek yang menaruh klip baru atau transisi ----

  const beririsan = (rentang, mulai, akhir) => rentang[0] < akhir && rentang[1] > mulai;

  // Semua track (indeks >= minimal) yang kosong di [mulai, akhir), urut dari bawah.
  function daftarKosong(konteks, mulai, akhir, minimal) {
    const hasil = [];
    const tracks = konteks.tracks || [];
    for (let t = minimal; t < tracks.length; t++) {
      if (!tracks[t].some((r) => beririsan(r, mulai, akhir))) hasil.push(t);
    }
    return hasil;
  }

  function trackKosong(konteks, mulai, akhir, minimal, dariAtas) {
    const d = daftarKosong(konteks, mulai, akhir, minimal);
    if (!d.length) return null;
    return dariAtas ? d[d.length - 1] : d[0];
  }

  // Salinan konteks yang track-nya bisa ditandai terpakai saat merencanakan banyak sisipan.
  function salinTrack(konteks) {
    return Object.assign({}, konteks, { tracks: (konteks.tracks || []).map((t) => t.slice()) });
  }
  const tandai = (konteks, track, mulai, akhir) => konteks.tracks[track].push([mulai, akhir]);

  function pathMedia(folderProyek, nama) {
    return `${folderProyek.replace(/[\\/]+$/, '')}\\KetikEfek_media\\${nama}`;
  }

  // Tepi klip terdekat dari playhead (maks detik). Tepi awal klip diutamakan (potongan di antara dua klip).
  function potonganTerdekat(konteks, maks) {
    const batas = maks === undefined ? 1 : maks;
    const ph = konteks.seq.playhead;
    const tracks = konteks.tracks || [];
    const pilihanTrack = (konteks.pilih || []).map((k) => k.track);
    const urutanTrack = tracks.map((_, i) => i)
      .sort((a, b) => (pilihanTrack.includes(b) ? 1 : 0) - (pilihanTrack.includes(a) ? 1 : 0) || a - b);
    let terbaik = null;
    for (const t of urutanTrack) {
      for (const [mulai, akhir] of tracks[t]) {
        for (const [detik, diAwal] of [[mulai, true], [akhir, false]]) {
          const jarak = Math.abs(detik - ph);
          if (jarak > batas + 1e-9) continue;
          const calon = { klip: { track: t, mulai }, diAwal, detik, jarak };
          const lebihBaik = !terbaik || jarak < terbaik.jarak - 1e-9 ||
            (Math.abs(jarak - terbaik.jarak) <= 1e-9 && terbaik.klip.track === t && diAwal && !terbaik.diAwal);
          if (lebihBaik) terbaik = calon;
        }
      }
    }
    if (!terbaik) return null;
    return { klip: terbaik.klip, diAwal: terbaik.diAwal, detik: terbaik.detik };
  }

  const NAMA_TRANSISI = { 'kilat-putih': 'Dip to White', dissolve: 'Cross Dissolve', 'fade-hitam': 'Dip to Black' };

  function rencanaTransisi(efek, v, konteks) {
    const p = potonganTerdekat(konteks);
    if (!p) return gagal(PESAN.tanpaPotongan);
    const fps = konteks.seq.fps;
    const detik = 'detik' in v ? v.detik : v.frame / fps;
    return {
      ok: true,
      langkah: [{ op: 'transisi', klip: p.klip, nama: NAMA_TRANSISI[efek.id], diAwal: p.diAwal, durasiTC: waktu.detikKeTimecode(detik, fps) }],
      ringkas: `${efek.nama} di ${waktu.detikKeTimecode(p.detik, fps)}`,
    };
  }

  // Sisipkan file overlay (looping) di track kosong, lalu atur opacity dan blend mode bila diketahui.
  function langkahOverlay(id, path, track, mulai, lama, opacity, blend) {
    const langkah = [
      { op: 'sisip', id, path, track, mulai, durasi: lama, ulang: true },
      nilaiL({ id }, KOMP_OPACITY, 'Opacity', opacity),
    ];
    if (blend !== null && blend !== undefined) langkah.push(nilaiL({ id }, KOMP_OPACITY, PROP_BLEND, blend));
    return langkah;
  }

  const CATATAN_BLEND = ' — atur blend mode manual';

  function rencanaOverlay(efek, v, konteks, gaya) {
    const grain = efek.id === 'grain';
    const path = grain ? gaya.fileGrain : gaya.fileDebu;
    if (!path) return gagal(`Pilih file ${grain ? 'grain' : 'debu'} di ⚙ dulu.`);
    const klip = konteks.pilih || [];
    if (!klip.length) return gagal(PESAN.tanpaKlip);
    const blend = grain ? gaya.blend.overlay : gaya.blend.screen;
    const ktx = salinTrack(konteks);
    let langkah = [];
    klip.forEach((k, i) => {
      if (langkah === null) return;
      const t = trackKosong(ktx, k.mulai, k.akhir, k.track + 1);
      if (t === null) {
        langkah = null;
        return;
      }
      tandai(ktx, t, k.mulai, k.akhir);
      langkah = langkah.concat(langkahOverlay(`o${i}`, path, t, k.mulai, durasi(k), v.opacity, blend));
    });
    if (langkah === null) return gagal(PESAN.tanpaTrackOverlay);
    const ringkas = `${efek.nama} · ${klip.length} klip` + (blend === null ? CATATAN_BLEND : '');
    return { ok: true, langkah, ringkas };
  }

  const kunciMuncul = (id, gaya, fps) => kunci({ id }, KOMP_OPACITY, 'Opacity', [[0, 0], [gaya.frameMuncul / fps, 100]]);

  function rencanaTeks(efek, v, konteks, gaya, aset) {
    if (!konteks.folderProyek) return gagal(PESAN.tanpaFolder);
    const bab = efek.id === 'kartu-bab';
    if (bab && !String(v.judul || '').trim()) return gagal(PESAN.tanpaJudul);
    if (!bab && !String(v.teks || '').trim()) return gagal(PESAN.tanpaTeks);
    if (!aset.pngTeks) return gagal(PESAN.tanpaGambar);
    const { playhead: ph, fps } = konteks.seq;
    const lama = v.detik;
    const kosong = daftarKosong(konteks, ph, ph + lama, 0);
    if (!kosong.length) return gagal(PESAN.tanpaTrackTeks);
    const pakaiDebu = bab && !!gaya.fileDebu && kosong.length >= 2;
    const trackTeks = pakaiDebu ? kosong[kosong.length - 2] : kosong[kosong.length - 1];
    const path = pathMedia(konteks.folderProyek, `${bab ? 'bab' : 'teks'}-${aset.cap || '0'}.png`);
    let langkah = [
      { op: 'tulisPng', path, base64: aset.pngTeks },
      { op: 'sisip', id: 't0', path, track: trackTeks, mulai: ph, durasi: lama },
      kunciMuncul('t0', gaya, fps),
    ];
    if (!bab) langkah.push(kunci({ id: 't0' }, PROP.motion, PROP.skala, [[0, 100], [lama, 103]]));
    let ringkas = efek.nama;
    if (pakaiDebu) {
      langkah = langkah.concat(langkahOverlay('d0', gaya.fileDebu, kosong[kosong.length - 1], ph, lama, 60, gaya.blend.screen));
      if (gaya.blend.screen === null) ringkas += CATATAN_BLEND;
    } else if (bab && gaya.fileDebu) {
      ringkas += ' (debu dilewati: tidak ada track kosong kedua)';
    }
    return { ok: true, langkah, ringkas };
  }

  function rencanaFreeze(efek, v, konteks, gaya, aset) {
    if (!konteks.folderProyek) return gagal(PESAN.tanpaFolder);
    if (!String(v.nama || '').trim()) return gagal(PESAN.tanpaNama);
    const klip = klipSasaran(efek, konteks);
    if (typeof klip === 'string') return gagal(klip);
    const k = klip[0];
    const { playhead: ph, fps } = konteks.seq;
    // Freeze tidak boleh melewati akhir klip pilihan, supaya klip lain tidak tertimpa.
    const lama = r6(Math.min(v.detik, k.akhir - ph));
    if (lama < 1 / fps) return gagal(PESAN.freezePendek);
    const trackNama = trackKosong(konteks, ph, ph + lama, k.track + 1);
    if (trackNama === null) return gagal(PESAN.tanpaTrackOverlay);
    if (!aset.pngNama) return gagal(PESAN.tanpaGambar);
    const cap = aset.cap || '0';
    const pathFreeze = pathMedia(konteks.folderProyek, `freeze-${cap}.png`);
    const pathNama = pathMedia(konteks.folderProyek, `nama-${cap}.png`);
    return {
      ok: true,
      langkah: [
        { op: 'eksporFrame', detik: ph, path: pathFreeze },
        { op: 'sisip', id: 'f0', path: pathFreeze, track: k.track, mulai: ph, durasi: lama },
        { op: 'tulisPng', path: pathNama, base64: aset.pngNama },
        { op: 'sisip', id: 'n0', path: pathNama, track: trackNama, mulai: ph, durasi: lama },
        kunciMuncul('n0', gaya, fps),
      ],
      ringkas: `${efek.nama}: ${v.nama.trim()}`,
    };
  }

  const KUNCI_DURASI = { 'teks-dramatis': 'dramatis', 'kartu-bab': 'bab', 'freeze-nama': 'freeze' };

  function rencanakan(efekId, nilai, konteks, gaya, aset) {
    const efek = katalog.cariEfek(efekId);
    if (!efek) return gagal(`Efek "${efekId}" tidak dikenal.`);
    const masukan = Object.assign({}, nilai);
    // Durasi bawaan efek teks diambil dari Gaya channel bila pengguna tidak mengisinya.
    if (KUNCI_DURASI[efekId] && !('detik' in masukan)) masukan.detik = gaya.durasi[KUNCI_DURASI[efekId]];
    const v = rapikanNilai(efek, masukan);
    const a = aset || {};

    if (efek.jenis === 'transisi') return rencanaTransisi(efek, v, konteks);
    if (efekId === 'debu' || (efekId === 'grain' && v.mode === 'overlay')) return rencanaOverlay(efek, v, konteks, gaya);
    if (efek.jenis === 'teks') return rencanaTeks(efek, v, konteks, gaya, a);
    if (efek.jenis === 'freeze') return rencanaFreeze(efek, v, konteks, gaya, a);

    const buatLangkah = PEMBUAT[efekId];
    if (!buatLangkah) return gagal(`Efek "${efek.nama}" belum didukung.`);
    const klip = klipSasaran(efek, konteks);
    if (typeof klip === 'string') return gagal(klip);
    let langkah = [];
    for (const k of klip) langkah = langkah.concat(buatLangkah(k, v, konteks, gaya, a));
    return { ok: true, langkah, ringkas: `${efek.nama} · ${klip.length} klip` };
  }

  return { PROP, rencanakan, rapikanNilai, potonganTerdekat, trackKosong, pathMedia };
});
