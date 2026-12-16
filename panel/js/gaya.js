// Gaya channel: font, warna, durasi, nilai Lumetri dan file overlay, disimpan di localStorage.
(function (root, buat) {
  'use strict';
  const modul = buat();
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.gaya = modul;
  }
})(this, function () {
  'use strict';

  const KUNCI = 'ketikEfek.gaya';

  // Nilai lumetri adalah tebakan awal; Yudis menggantinya dengan angka preset Hangat-Redup miliknya.
  // blend null = indeks Blend Mode Premiere belum diketahui (diisi setelah uji manual).
  const GAYA_BAWAAN = Object.freeze({
    fontJudul: 'Cormorant Garamond',
    beratJudul: 600,
    ukuranDramatis: 72,
    ukuranBab: 80,
    fontKecil: 'Inter',
    ukuranKecil: 24,
    spasiKecil: 0.3,
    warna: '#F3E3C3',
    frameMuncul: 12,
    durasi: Object.freeze({ dramatis: 4, bab: 3, freeze: 3 }),
    lumetri: Object.freeze({ suhu: 15, eksposur: -0.3, kontras: 10, saturasi: 85, vignette: -1 }),
    fileDebu: '',
    fileGrain: '',
    blend: Object.freeze({ overlay: null, screen: null }),
  });

  const BERSARANG = ['durasi', 'lumetri', 'blend'];
  const isObjek = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const salinBawaan = () => JSON.parse(JSON.stringify(GAYA_BAWAAN));

  // Hanya kunci yang dikenal yang diambil; objek bersarang digabung per kunci.
  function gabung(data) {
    const hasil = salinBawaan();
    if (!isObjek(data)) return hasil;
    for (const k of Object.keys(hasil)) {
      if (!(k in data)) continue;
      if (BERSARANG.includes(k)) {
        if (!isObjek(data[k])) continue;
        for (const sub of Object.keys(hasil[k])) if (sub in data[k]) hasil[k][sub] = data[k][sub];
      } else {
        hasil[k] = data[k];
      }
    }
    return hasil;
  }

  const angkaPositif = (v) => typeof v === 'number' && isFinite(v) && v > 0;
  const angkaHingga = (v) => typeof v === 'number' && isFinite(v);
  const teksIsi = (v) => typeof v === 'string' && v.trim().length > 0;

  function validasi(g) {
    const pesan = [];
    if (!teksIsi(g.fontJudul)) pesan.push('Nama font judul tidak boleh kosong.');
    if (!teksIsi(g.fontKecil)) pesan.push('Nama font kecil tidak boleh kosong.');
    if (!(Number.isInteger(g.beratJudul) && g.beratJudul >= 100 && g.beratJudul <= 900)) {
      pesan.push('Ketebalan font judul harus 100–900.');
    }
    for (const [k, label] of [['ukuranDramatis', 'teks dramatis'], ['ukuranBab', 'judul bab'], ['ukuranKecil', 'teks kecil']]) {
      if (!angkaPositif(g[k])) pesan.push(`Ukuran ${label} harus lebih dari 0.`);
    }
    if (!(angkaHingga(g.spasiKecil) && g.spasiKecil >= 0)) pesan.push('Spasi huruf teks kecil tidak boleh negatif.');
    if (!(typeof g.warna === 'string' && /^#[0-9A-Fa-f]{6}$/.test(g.warna))) {
      pesan.push('Warna teks harus berformat #RRGGBB, contoh #F3E3C3.');
    }
    if (!(Number.isInteger(g.frameMuncul) && g.frameMuncul >= 0)) pesan.push('Durasi muncul harus bilangan bulat frame (0 atau lebih).');
    for (const [k, label] of [['dramatis', 'teks dramatis'], ['bab', 'kartu bab'], ['freeze', 'freeze frame']]) {
      if (!angkaPositif(g.durasi && g.durasi[k])) pesan.push(`Durasi ${label} harus lebih dari 0 detik.`);
    }
    for (const k of ['suhu', 'eksposur', 'kontras', 'saturasi', 'vignette']) {
      if (!angkaHingga(g.lumetri && g.lumetri[k])) pesan.push(`Nilai Lumetri "${k}" harus angka.`);
    }
    for (const k of ['fileDebu', 'fileGrain']) {
      if (typeof g[k] !== 'string') pesan.push(`Path ${k === 'fileDebu' ? 'file debu' : 'file grain'} harus teks.`);
    }
    for (const k of ['overlay', 'screen']) {
      const v = g.blend && g.blend[k];
      if (!(v === null || (Number.isInteger(v) && v >= 0))) pesan.push(`Indeks blend mode ${k} harus kosong atau bilangan bulat 0 atau lebih.`);
    }
    return pesan;
  }

  function muat(storage) {
    let teks = null;
    try {
      teks = storage.getItem(KUNCI);
    } catch (e) {
      return salinBawaan();
    }
    if (!teks) return salinBawaan();
    try {
      const g = gabung(JSON.parse(teks));
      return validasi(g).length ? salinBawaan() : g;
    } catch (e) {
      return salinBawaan();
    }
  }

  function simpan(storage, gaya) {
    const pesan = validasi(gaya);
    if (pesan.length) return { ok: false, pesan: pesan.join(' ') };
    try {
      storage.setItem(KUNCI, JSON.stringify(gaya));
      return { ok: true };
    } catch (e) {
      return { ok: false, pesan: 'Gaya channel gagal disimpan di panel. Coba ekspor ke file sebagai cadangan.' };
    }
  }

  function eksporJson(gaya) {
    return JSON.stringify(gaya, null, 2);
  }

  function imporJson(teks) {
    let data;
    try {
      data = JSON.parse(teks);
    } catch (e) {
      return { ok: false, pesan: 'File gaya bukan JSON yang valid.' };
    }
    if (!isObjek(data)) return { ok: false, pesan: 'File gaya bukan JSON yang valid.' };
    const gaya = gabung(data);
    const pesan = validasi(gaya);
    return pesan.length ? { ok: false, pesan: pesan.join(' ') } : { ok: true, gaya };
  }

  return { KUNCI, GAYA_BAWAAN, muat, simpan, validasi, eksporJson, imporJson };
});
