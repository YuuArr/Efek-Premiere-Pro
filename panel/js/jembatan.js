// Jembatan panel -> ExtendScript lewat window.__adobe_cep__.evalScript (tanpa CSInterface.js).
(function (root, buat) {
  'use strict';
  const modul = buat(root);
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.jembatan = modul;
  }
})(this, function (root) {
  'use strict';

  const GAGAL = 'Skrip Premiere gagal dijalankan.';

  // JSON valid sebagai literal ES3; semua non-ASCII di-escape supaya U+2028/2029 dan emoji aman.
  function skripPanggil(nama, arg) {
    if (!/^[A-Za-z]+$/.test(nama)) throw new Error(`nama fungsi host tidak valid: ${nama}`);
    const isi = arg === undefined ? '' : JSON.stringify(arg).replace(/[\u007f-￿]/g,
      (c) => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
    return `KE.${nama}(${isi})`;
  }

  function evalScriptBawaan(skrip, cb) {
    root.__adobe_cep__.evalScript(skrip, cb);
  }

  function jalankanSkrip(skrip, evalScript) {
    return new Promise((selesai) => (evalScript || evalScriptBawaan)(skrip, selesai));
  }

  async function panggil(nama, arg, evalScript) {
    const balasan = await jalankanSkrip(skripPanggil(nama, arg), evalScript);
    if (!balasan || balasan === 'EvalScript error.') return { ok: false, pesan: GAGAL };
    try {
      return JSON.parse(balasan);
    } catch (e) {
      return { ok: false, pesan: GAGAL };
    }
  }

  async function panggilTeks(nama, evalScript) {
    const balasan = await jalankanSkrip(skripPanggil(nama), evalScript);
    return !balasan || balasan === 'EvalScript error.' ? GAGAL : balasan;
  }

  return { skripPanggil, panggil, panggilTeks };
});
