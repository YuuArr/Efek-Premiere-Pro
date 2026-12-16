// Rencana: efek + nilai + konteks Premiere -> daftar langkah JSON yang dijalankan host.
// Murni (tanpa DOM/Premiere) supaya bisa diuji di Node.
(function (root, buat) {
  'use strict';
  const ambil = (nama) => (typeof module === 'object' && module.exports ? require(`./${nama}.js`) : root.KE[nama]);
  const modul = buat(ambil('katalog'));
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.rencana = modul;
  }
})(this, function (katalog) {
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
  };

  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const jepit = (x, min, max) => Math.min(max, Math.max(min, x));
  const ref = (klip) => ({ track: klip.track, mulai: klip.mulai });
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

  function rencanakan(efekId, nilai, konteks, gaya, aset) {
    const efek = katalog.cariEfek(efekId);
    if (!efek) return gagal(`Efek "${efekId}" tidak dikenal.`);
    const buatLangkah = PEMBUAT[efekId];
    if (!buatLangkah) return gagal(`Efek "${efek.nama}" belum didukung.`);
    const v = rapikanNilai(efek, nilai);
    const klip = klipSasaran(efek, konteks);
    if (typeof klip === 'string') return gagal(klip);
    let langkah = [];
    for (const k of klip) {
      const hasil = buatLangkah(k, v, konteks, gaya, aset || {});
      if (typeof hasil === 'string') return gagal(hasil);
      langkah = langkah.concat(hasil);
    }
    return { ok: true, langkah, ringkas: `${efek.nama} · ${klip.length} klip` };
  }

  return { PROP, rencanakan, rapikanNilai };
});
