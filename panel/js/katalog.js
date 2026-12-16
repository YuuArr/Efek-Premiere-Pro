// Katalog 18 efek Ketik Efek. Data murni: dipakai panel (window.KE.katalog) dan tes Node.
(function (root, buat) {
  'use strict';
  const modul = buat();
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.katalog = modul;
  }
})(this, function () {
  'use strict';

  const angka = (id, label, bawaan, min, max, langkah, satuan, ekstra) =>
    Object.assign({ id, label, tipe: 'angka', bawaan, min, max, langkah, satuan }, ekstra || {});
  const pilihan = (id, label, bawaan, opsi) => ({ id, label, tipe: 'pilihan', bawaan, opsi });
  const teks = (id, label, bawaan) => ({ id, label, tipe: 'teks', bawaan });
  const titik = (id, label, bawaan) => ({ id, label, tipe: 'titik', bawaan });

  const ARAH_GESER = [
    { nilai: 'kiri', label: '◀' },
    { nilai: 'kanan', label: '▶' },
    { nilai: 'atas', label: '▲' },
    { nilai: 'bawah', label: '▼' },
  ];

  // live = false: efek yang menaruh klip/transisi baru, diterapkan ulang lewat tombol, bukan slider.
  const efek = (id, nama, sinonim, jenis, sasaran, parameter) => ({
    id,
    nama,
    sinonim,
    jenis,
    sasaran,
    parameter,
    live: !['transisi', 'overlay', 'teks', 'freeze'].includes(jenis),
  });

  const KATALOG = [
    efek('hangat-redup', 'Warna Hangat-Redup', ['hangat redup', 'warna channel', 'lumetri', 'warna', 'color grading'],
      'komponen', 'pilihan', [angka('intensitas', 'Intensitas', 100, 0, 100, 5, '%')]),
    efek('grain', 'Grain', ['noise', 'film grain', 'bintik', 'overlay grain', 'butiran'],
      'komponen', 'pilihan', [
        pilihan('mode', 'Mode', 'noise', [
          { nilai: 'noise', label: 'Noise' },
          { nilai: 'overlay', label: 'Overlay file grain' },
        ]),
        angka('noise', 'Noise', 6, 0, 30, 1, '%'),
        angka('opacity', 'Opacity overlay', 20, 0, 100, 5, '%'),
      ]),
    efek('debu', 'Overlay debu', ['dust', 'debu', 'overlay debu', 'kotoran film'],
      'overlay', 'pilihan', [angka('opacity', 'Opacity', 60, 0, 100, 5, '%')]),
    efek('bisukan', 'Bisukan audio klip', ['mute', 'bisu', 'matikan suara', 'tanpa suara', 'senyap'],
      'audio', 'pilihan', []),
    efek('zoom-pelan', 'Zoom pelan', ['zoom in', 'zoom out', 'perbesar pelan', 'zoom', 'perkecil pelan'],
      'gerak', 'pilihan', [
        angka('akhir', 'Zoom akhir', 104, 100, 200, 1, '%'),
        pilihan('arah', 'Arah', 'masuk', [
          { nilai: 'masuk', label: 'Masuk' },
          { nilai: 'keluar', label: 'Keluar' },
        ]),
      ]),
    efek('zoom-titik', 'Zoom ke titik', ['zoom ke', 'zoom balon', 'fokus ke', 'zoom detail', 'perbesar ke'],
      'gerak', 'pilihan', [
        angka('akhir', 'Zoom akhir', 140, 100, 300, 5, '%'),
        titik('titik', 'Titik tujuan', [0.5, 0.5]),
      ]),
    efek('ken-burns', 'Ken Burns', ['geser pelan', 'pan', 'panel komik', 'kenburns', 'geser'],
      'gerak', 'pilihan', [
        angka('akhir', 'Zoom akhir', 110, 100, 200, 1, '%'),
        pilihan('geser', 'Arah geser', 'kanan', ARAH_GESER),
        angka('jarak', 'Jarak geser', 5, 0, 30, 1, '%'),
      ]),
    efek('perlambat', 'Perlambat', ['slow motion', 'speed', 'lambat', 'slowmo', 'kecepatan'],
      'kecepatan', 'pilihan', [angka('persen', 'Kecepatan', 80, 10, 99, 1, '%', { cepat: [60, 70, 80] })]),
    efek('guncangan', 'Guncangan', ['shake', 'getar', 'guncang', 'camera shake', 'gempa'],
      'gerak', 'playhead', [
        angka('frame', 'Lama', 6, 2, 48, 1, 'frame'),
        angka('amplitudo', 'Kekuatan', 12, 1, 100, 1, 'px'),
      ]),
    efek('kilat-putih', 'Kilat putih', ['flash', 'dip to white', 'kilat', 'flash putih', 'putih'],
      'transisi', 'potongan', [angka('frame', 'Durasi', 4, 1, 24, 1, 'frame')]),
    efek('dissolve', 'Dissolve', ['cross dissolve', 'larut', 'transisi halus', 'crossfade', 'transisi'],
      'transisi', 'potongan', [angka('frame', 'Durasi', 12, 2, 96, 1, 'frame')]),
    efek('fade-hitam', 'Fade ke hitam', ['dip to black', 'fade', 'gelap', 'fade out', 'hitam'],
      'transisi', 'potongan', [angka('detik', 'Durasi', 1, 0.2, 5, 0.1, 'dtk')]),
    efek('blur-bertahap', 'Blur bertahap', ['blur', 'kabur pelan', 'gaussian blur', 'kabur', 'buram'],
      'komponen', 'pilihan', [
        angka('akhir', 'Blur akhir', 15, 1, 100, 1, ''),
        angka('detik', 'Lama di akhir klip', 1, 0.2, 5, 0.1, 'dtk'),
      ]),
    efek('saturasi', 'Kurangi saturasi', ['saturasi', 'pudar', 'desaturasi', 'saturation', 'kusam'],
      'komponen', 'pilihan', [angka('nilai', 'Saturasi', 70, 0, 200, 5, '')]),
    efek('vignette', 'Vignette', ['vinyet', 'tepi gelap', 'vignet', 'pinggir gelap'],
      'komponen', 'pilihan', [angka('nilai', 'Kekuatan', -2, -5, 5, 0.1, '')]),
    efek('teks-dramatis', 'Teks dramatis', ['teks', 'kutipan', 'quote', 'tulisan', 'kalimat'],
      'teks', 'playhead', [teks('teks', 'Teks', ''), angka('detik', 'Durasi', 4, 1, 15, 0.5, 'dtk')]),
    efek('kartu-bab', 'Kartu bab', ['bab', 'lapisan', 'judul bagian', 'chapter', 'judul'],
      'teks', 'playhead', [
        teks('kecil', 'Teks kecil', 'LAPISAN 1'),
        teks('judul', 'Judul', ''),
        angka('detik', 'Durasi', 3, 1, 15, 0.5, 'dtk'),
      ]),
    efek('freeze-nama', 'Freeze + nama', ['freeze', 'bekukan', 'nama karakter', 'freeze frame', 'diam'],
      'freeze', 'playhead', [teks('nama', 'Nama karakter', ''), angka('detik', 'Durasi', 3, 1, 10, 0.5, 'dtk')]),
  ];

  const salin = (v) => (Array.isArray(v) ? v.slice() : v);

  function cariEfek(id) {
    return KATALOG.find((e) => e.id === id);
  }

  function nilaiBawaan(e) {
    const hasil = {};
    for (const p of e.parameter) hasil[p.id] = salin(p.bawaan);
    return hasil;
  }

  return { KATALOG, cariEfek, nilaiBawaan };
});
