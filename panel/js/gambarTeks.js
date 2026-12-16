// Teks -> gambar PNG: tata letak murni (diuji di Node) + render canvas (di panel).
(function (root, buat) {
  'use strict';
  const modul = buat(root);
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.gambarTeks = modul;
  }
})(this, function (root) {
  'use strict';

  const ACUAN = 1080; // ukuran font Gaya channel berlaku untuk sisi pendek 1080 px
  const TINGGI_BARIS = 1.25;
  const LEBAR_MAKS = 0.8;
  const MARGIN_NAMA = 0.06;

  // Bungkus per kata; "\n" memaksa baris baru; kata yang terlalu panjang tetap satu baris.
  function bungkus(teks, maks, ukur) {
    const hasil = [];
    for (const paragraf of String(teks).split(/\r?\n/)) {
      let baris = '';
      for (const kata of paragraf.split(/\s+/).filter(Boolean)) {
        const coba = baris ? `${baris} ${kata}` : kata;
        if (baris && ukur(coba) > maks) {
          hasil.push(baris);
          baris = kata;
        } else {
          baris = coba;
        }
      }
      if (baris) hasil.push(baris);
    }
    return hasil;
  }

  const fontCss = (berat, ukuran, keluarga) => `${berat} ${ukuran}px "${keluarga}"`;

  let kanvasUkur = null;
  function ukurLebarCanvas(teks, ukuran, spasiEm, font) {
    if (!kanvasUkur) kanvasUkur = root.document.createElement('canvas').getContext('2d');
    kanvasUkur.font = font;
    return kanvasUkur.measureText(teks).width + teks.length * ukuran * (spasiEm || 0);
  }

  // jenis: "dramatis" (tengah, latar hitam), "bab" (teks kecil + judul, latar hitam), "nama" (kiri bawah, transparan).
  function tataTeks(opsi) {
    const { jenis, lebar, tinggi, gaya } = opsi;
    const ukurLebar = opsi.ukurLebar || ukurLebarCanvas;
    const skala = Math.min(lebar, tinggi) / ACUAN;
    const maks = lebar * LEBAR_MAKS;
    const blok = (teks, keluarga, berat, ukuranGaya, spasi, rata) => {
      const ukuran = Math.round(ukuranGaya * skala * 100) / 100;
      const font = fontCss(berat, ukuran, keluarga);
      return bungkus(teks, maks, (t) => ukurLebar(t, ukuran, spasi, font))
        .map((t) => ({ teks: t, font, ukuran, berat, spasi, rata, warna: gaya.warna, x: 0, y: 0 }));
    };

    let baris;
    if (jenis === 'bab') {
      baris = blok(String(opsi.kecil || '').toUpperCase(), gaya.fontKecil, 400, gaya.ukuranKecil, gaya.spasiKecil, 'center')
        .concat(blok(opsi.judul || '', gaya.fontJudul, gaya.beratJudul, gaya.ukuranBab, 0, 'center'));
    } else if (jenis === 'nama') {
      baris = blok(opsi.teks || '', gaya.fontJudul, gaya.beratJudul, gaya.ukuranDramatis * 0.6, 0, 'left');
    } else {
      baris = blok(opsi.teks || '', gaya.fontJudul, gaya.beratJudul, gaya.ukuranDramatis, 0, 'center');
    }

    const tinggiBaris = baris.map((b) => b.ukuran * TINGGI_BARIS);
    const total = tinggiBaris.reduce((a, b) => a + b, 0);
    let y = jenis === 'nama' ? tinggi * (1 - MARGIN_NAMA) - total : tinggi / 2 - total / 2;
    baris.forEach((b, i) => {
      b.y = y + tinggiBaris[i] / 2;
      b.x = jenis === 'nama' ? lebar * MARGIN_NAMA : lebar / 2;
      y += tinggiBaris[i];
    });
    return { baris, latar: jenis === 'nama' ? null : '#000000' };
  }

  // Font terpasang bila lebarnya berbeda dari font cadangan. document.fonts.check tidak andal untuk font sistem.
  function fontTerpasang(keluarga) {
    const ctx = root.document.createElement('canvas').getContext('2d');
    const contoh = 'mmmmmmmmmmlli WQ@#';
    return ['monospace', 'serif'].some((cadangan) => {
      ctx.font = `72px ${cadangan}`;
      const dasar = ctx.measureText(contoh).width;
      ctx.font = `72px "${keluarga}", ${cadangan}`;
      return ctx.measureText(contoh).width !== dasar;
    });
  }

  function gambarBaris(ctx, b) {
    ctx.font = b.font;
    ctx.fillStyle = b.warna;
    ctx.textBaseline = 'middle';
    if (!b.spasi) {
      ctx.textAlign = b.rata;
      ctx.fillText(b.teks, b.x, b.y);
      return;
    }
    // Chromium 61 belum punya ctx.letterSpacing: gambar huruf satu per satu.
    const tambahan = b.spasi * b.ukuran;
    const lebar = ctx.measureText(b.teks).width + tambahan * (b.teks.length - 1);
    let x = b.rata === 'center' ? b.x - lebar / 2 : b.x;
    ctx.textAlign = 'left';
    for (const huruf of b.teks) {
      ctx.fillText(huruf, x, b.y);
      x += ctx.measureText(huruf).width + tambahan;
    }
  }

  // Hasil: base64 PNG tanpa awalan "data:image/png;base64,".
  async function renderPng(tata, lebar, tinggi) {
    const doc = root.document;
    if (doc.fonts && doc.fonts.load) {
      await Promise.all(tata.baris.map((b) => doc.fonts.load(b.font, b.teks).catch(() => null)));
    }
    const kanvas = doc.createElement('canvas');
    kanvas.width = lebar;
    kanvas.height = tinggi;
    const ctx = kanvas.getContext('2d');
    if (tata.latar) {
      ctx.fillStyle = tata.latar;
      ctx.fillRect(0, 0, lebar, tinggi);
    } else {
      // Tanpa latar (nama karakter): bayangan lembut supaya terbaca di atas video.
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = Math.round(Math.min(lebar, tinggi) / 90);
    }
    for (const b of tata.baris) gambarBaris(ctx, b);
    return kanvas.toDataURL('image/png').split(',')[1];
  }

  return { bungkus, tataTeks, renderPng, fontTerpasang };
});
