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
  const TANDA_GALAT = 'KE_GALAT:';

  // JSON valid sebagai literal ES3; semua non-ASCII di-escape supaya U+2028/2029 dan emoji aman.
  function literal(nilai) {
    return JSON.stringify(nilai).replace(/[\u007f-\uffff]/g,
      (c) => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
  }

  // Galat host dikembalikan sebagai teks KE_GALAT:..., bukan dilempar (dilempar = dialog "Run Script Error").
  function skripPanggil(nama, arg) {
    if (!/^[A-Za-z]+$/.test(nama)) throw new Error(`nama fungsi host tidak valid: ${nama}`);
    const isi = arg === undefined ? '' : literal(arg);
    return `(function(){try{return KE.${nama}(${isi});}catch(e){return "${TANDA_GALAT}"+e;}})()`;
  }

  // Path ekstensi dari CEP ("file:///C:/..%20..") -> folder host ("C:/.. ../host").
  function folderHost(mentah) {
    let p = String(mentah);
    try {
      p = decodeURI(p);
    } catch (e) {
      // biarkan apa adanya
    }
    p = p.replace(/\\/g, '/').replace(/^file:\/\//, '');
    if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
    return `${p.replace(/\/+$/, '')}/host`;
  }

  // Tanpa pembungkus fungsi: $.evalFile dari dalam fungsi membuat definisi host menjadi lokal.
  // Nilai balasan = ekspresi terakhir skrip (KE_HASIL_MUAT).
  function skripMuat(folder) {
    const f = literal(folder);
    return `KE_FOLDER_HOST=${f};KE_HASIL_MUAT="";` +
      `try{$.evalFile(KE_FOLDER_HOST+"/ketikefek.jsx");` +
      `KE_HASIL_MUAT=KE.galatMuat?"${TANDA_GALAT}"+KE.galatMuat:` +
      `(typeof keJson==="function"&&typeof KE.konteks==="function"?"ok":"${TANDA_GALAT}fungsi host tidak lengkap");` +
      `}catch(e){KE_HASIL_MUAT="${TANDA_GALAT}"+e+" ["+KE_FOLDER_HOST+"/ketikefek.jsx]";}KE_HASIL_MUAT`;
  }

  const galatHost = (b) => typeof b === 'string' && b.indexOf(TANDA_GALAT) === 0;

  function evalScriptBawaan(skrip, cb) {
    root.__adobe_cep__.evalScript(skrip, cb);
  }

  function jalankanSkrip(skrip, evalScript) {
    return new Promise((selesai) => (evalScript || evalScriptBawaan)(skrip, selesai));
  }

  async function panggil(nama, arg, evalScript) {
    const balasan = await jalankanSkrip(skripPanggil(nama, arg), evalScript);
    if (galatHost(balasan)) return { ok: false, pesan: `Skrip Premiere galat: ${balasan.slice(TANDA_GALAT.length)}` };
    if (!balasan || balasan === 'EvalScript error.') return { ok: false, pesan: GAGAL };
    try {
      return JSON.parse(balasan);
    } catch (e) {
      return { ok: false, pesan: GAGAL };
    }
  }

  async function panggilTeks(nama, evalScript) {
    const balasan = await jalankanSkrip(skripPanggil(nama), evalScript);
    if (galatHost(balasan)) return `Skrip Premiere galat: ${balasan.slice(TANDA_GALAT.length)}`;
    return !balasan || balasan === 'EvalScript error.' ? GAGAL : balasan;
  }

  // Muat ulang host dari folder ekstensi. Dipanggil sekali saat panel dibuka.
  async function muatHost(evalScript, getSystemPath) {
    const awal = 'Skrip host gagal dimuat: ';
    let skrip;
    try {
      const sp = getSystemPath || ((jenis) => root.__adobe_cep__.getSystemPath(jenis));
      skrip = skripMuat(folderHost(sp('extension')));
    } catch (e) {
      return { ok: false, pesan: awal + e.message };
    }
    const balasan = await jalankanSkrip(skrip, evalScript);
    if (balasan === 'ok') return { ok: true };
    return { ok: false, pesan: awal + (String(balasan || '').replace(TANDA_GALAT, '') || 'tanpa balasan') };
  }

  return { skripPanggil, skripMuat, folderHost, panggil, panggilTeks, muatHost };
});
