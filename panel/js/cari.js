// Pencarian efek: cocok persis, awalan, mengandung, lalu salah ketik per kata.
(function (root, buat) {
  'use strict';
  const modul = buat();
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.cari = modul;
  }
})(this, function () {
  'use strict';

  const MAKS_HASIL = 6;
  const SKOR = { persis: 4, awalan: 3, mengandung: 2, mirip: 1 };

  function normalisasi(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/-/g, ' ')
      .replace(/[^a-z0-9 ]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Jarak edit dengan huruf bersebelahan tertukar dihitung 1 (optimal string alignment).
  function levenshtein(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) d.push([i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const biaya = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + biaya);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[a.length][b.length];
  }

  function batasSalah(panjang) {
    if (panjang >= 7) return 2;
    if (panjang >= 4) return 1;
    return 0;
  }

  // Setiap kata kueri harus cocok dengan salah satu kata target: kata pendek lewat awalan,
  // kata panjang boleh salah ketik sesuai batasSalah.
  function mirip(kueri, target) {
    const kataTarget = target.split(' ');
    return kueri.split(' ').every((k) =>
      kataTarget.some((t) => t.startsWith(k) || (batasSalah(k.length) > 0 && levenshtein(k, t) <= batasSalah(k.length))));
  }

  function skorTeks(kueri, target) {
    if (target === kueri) return SKOR.persis;
    if (target.startsWith(kueri)) return SKOR.awalan;
    if (target.includes(kueri)) return SKOR.mengandung;
    if (mirip(kueri, target)) return SKOR.mirip;
    return 0;
  }

  function skorEfek(kueri, efek) {
    let terbaik = 0;
    for (const t of [efek.nama].concat(efek.sinonim, [efek.id])) {
      terbaik = Math.max(terbaik, skorTeks(kueri, normalisasi(t)));
      if (terbaik === SKOR.persis) break;
    }
    return terbaik;
  }

  function cari(kueri, katalog, pakai) {
    const q = normalisasi(kueri);
    if (!q) return [];
    const hitung = pakai || {};
    return katalog
      .map((efek, urutan) => ({ efek, urutan, skor: skorEfek(q, efek), pakai: hitung[efek.id] || 0 }))
      .filter((x) => x.skor > 0)
      .sort((a, b) => b.skor - a.skor || b.pakai - a.pakai || a.urutan - b.urutan)
      .slice(0, MAKS_HASIL)
      .map((x) => x.efek);
  }

  return { normalisasi, levenshtein, cari };
});
