// UI panel Ketik Efek: cari efek, Enter untuk memasang, slider untuk mengatur, ⚙ untuk Gaya channel.
(function () {
  'use strict';

  const { katalog, cari, gaya: Gaya, rencana, jembatan, gambarTeks } = window.KE;
  const el = (id) => document.getElementById(id);
  const buat = (tag, kelas, teks) => {
    const e = document.createElement(tag);
    if (kelas) e.className = kelas;
    if (teks !== undefined) e.textContent = teks;
    return e;
  };

  const KUNCI_PAKAI = 'ketikEfek.pakai';
  const JEDA_SLIDER = 150;
  const KUNCI_DURASI = { 'teks-dramatis': 'dramatis', 'kartu-bab': 'bab', 'freeze-nama': 'freeze' };
  const TEKS_WAJIB = { 'teks-dramatis': 'teks', 'kartu-bab': 'judul', 'freeze-nama': 'nama' };

  const state = {
    hasil: [],
    indeks: 0,
    efek: null,
    nilai: null,
    sudah: false,
    sibuk: false,
    antre: false,
    timer: null,
    gaya: Gaya.muat(localStorage),
    pakai: muatPakai(),
  };

  function muatPakai() {
    try {
      const data = JSON.parse(localStorage.getItem(KUNCI_PAKAI) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      return {};
    }
  }

  function catatPakai(id) {
    state.pakai[id] = (state.pakai[id] || 0) + 1;
    try {
      localStorage.setItem(KUNCI_PAKAI, JSON.stringify(state.pakai));
    } catch (e) {
      // Hitungan pemakaian hanya untuk urutan hasil; aman diabaikan.
    }
  }

  function status(teks, jenis) {
    const s = el('status');
    s.textContent = teks;
    s.className = jenis || '';
  }

  // ---- Pencarian ----

  function tampilkanHasil() {
    const ul = el('hasil');
    ul.textContent = '';
    state.hasil.forEach((efek, i) => {
      const li = buat('li', i === state.indeks ? 'aktif' : '');
      li.setAttribute('role', 'option');
      li.appendChild(buat('span', 'nama', efek.nama));
      li.appendChild(buat('span', 'sinonim', efek.sinonim.slice(0, 2).join(', ')));
      li.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        pilih(efek);
      });
      ul.appendChild(li);
    });
  }

  function saatMengetik() {
    state.hasil = cari.cari(el('cari').value, katalog.KATALOG, state.pakai);
    state.indeks = 0;
    tampilkanHasil();
    if (el('cari').value.trim() && !state.hasil.length) status('Tidak ketemu. Coba: zoom, blur, teks, warna, fade.', '');
    else if (!state.efek) status('', '');
  }

  function tombolCari(ev) {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      if (!state.hasil.length) return;
      ev.preventDefault();
      const arah = ev.key === 'ArrowDown' ? 1 : -1;
      state.indeks = (state.indeks + arah + state.hasil.length) % state.hasil.length;
      tampilkanHasil();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (state.hasil[state.indeks]) pilih(state.hasil[state.indeks]);
    } else if (ev.key === 'Escape') {
      el('cari').value = '';
      saatMengetik();
    }
  }

  // ---- Efek terpilih dan parameternya ----

  function pilih(efek) {
    state.efek = efek;
    state.nilai = katalog.nilaiBawaan(efek);
    if (KUNCI_DURASI[efek.id]) state.nilai.detik = state.gaya.durasi[KUNCI_DURASI[efek.id]];
    state.sudah = false;
    state.hasil = [];
    tampilkanHasil();
    el('cari').value = '';
    tampilkanParameter();
    const wajib = TEKS_WAJIB[efek.id];
    if (wajib) {
      const input = el(`param-${wajib}`);
      if (input) input.focus();
      status('Isi teksnya, lalu tekan Enter.', '');
    } else {
      terapkan();
    }
  }

  // Grain mode overlay menyisipkan klip baru, jadi tidak boleh diterapkan otomatis saat slider digeser.
  const live = () => state.efek.live && !(state.efek.id === 'grain' && state.nilai.mode === 'overlay');

  function ubahNilai(id, nilai) {
    state.nilai[id] = nilai;
    if (state.sudah && live()) {
      clearTimeout(state.timer);
      state.timer = setTimeout(terapkan, JEDA_SLIDER);
    }
  }

  const format = (v, p) => `${Math.round(v * 100) / 100}${p.satuan ? ' ' + p.satuan : ''}`;

  function kontrolAngka(p, wadah) {
    const label = buat('label');
    const nilaiTeks = buat('span', '', format(state.nilai[p.id], p));
    label.appendChild(buat('span', '', p.label));
    label.appendChild(nilaiTeks);
    const range = buat('input');
    Object.assign(range, { type: 'range', min: p.min, max: p.max, step: p.langkah || 1, value: state.nilai[p.id], id: `param-${p.id}` });
    range.addEventListener('input', () => {
      nilaiTeks.textContent = format(Number(range.value), p);
      ubahNilai(p.id, Number(range.value));
    });
    wadah.appendChild(label);
    wadah.appendChild(range);
    if (p.cepat) {
      const cepat = buat('div', 'cepat');
      for (const v of p.cepat) {
        const b = buat('button', '', format(v, p));
        b.addEventListener('click', () => {
          range.value = v;
          nilaiTeks.textContent = format(v, p);
          ubahNilai(p.id, v);
          if (!state.sudah || !live()) terapkan();
        });
        cepat.appendChild(b);
      }
      wadah.appendChild(cepat);
    }
  }

  function kontrolPilihan(p, wadah) {
    wadah.appendChild(buat('label', '', p.label));
    const grup = buat('div', 'pilihan');
    for (const o of p.opsi) {
      const b = buat('button', state.nilai[p.id] === o.nilai ? 'aktif' : '', o.label);
      b.addEventListener('click', () => {
        Array.from(grup.children).forEach((x) => x.classList.remove('aktif'));
        b.classList.add('aktif');
        ubahNilai(p.id, o.nilai);
        tampilkanTombolTerapkan();
      });
      grup.appendChild(b);
    }
    wadah.appendChild(grup);
  }

  function kontrolTitik(p, wadah) {
    wadah.appendChild(buat('label', '', p.label));
    const grid = buat('div', 'grid-titik');
    for (const y of [0.2, 0.5, 0.8]) {
      for (const x of [0.2, 0.5, 0.8]) {
        const aktif = state.nilai[p.id][0] === x && state.nilai[p.id][1] === y;
        const b = buat('button', aktif ? 'aktif' : '', '•');
        b.title = `${Math.round(x * 100)}%, ${Math.round(y * 100)}%`;
        b.addEventListener('click', () => {
          Array.from(grid.children).forEach((c) => c.classList.remove('aktif'));
          b.classList.add('aktif');
          ubahNilai(p.id, [x, y]);
        });
        grid.appendChild(b);
      }
    }
    wadah.appendChild(grid);
  }

  function kontrolTeks(p, wadah) {
    wadah.appendChild(buat('label', '', p.label));
    const input = buat('input');
    Object.assign(input, { type: 'text', value: state.nilai[p.id], id: `param-${p.id}`, spellcheck: false });
    input.addEventListener('input', () => { state.nilai[p.id] = input.value; });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        terapkan();
      }
    });
    wadah.appendChild(input);
  }

  const KONTROL = { angka: kontrolAngka, pilihan: kontrolPilihan, titik: kontrolTitik, teks: kontrolTeks };

  function tampilkanParameter() {
    const sec = el('parameter');
    sec.textContent = '';
    sec.hidden = false;
    sec.appendChild(buat('h3', '', state.efek.nama));
    for (const p of state.efek.parameter) {
      const wadah = buat('div', 'param');
      KONTROL[p.tipe](p, wadah);
      sec.appendChild(wadah);
    }
    const tombol = buat('div', 'tombol-baris');
    tombol.id = 'tombolEfek';
    sec.appendChild(tombol);
    tampilkanTombolTerapkan();
  }

  function tampilkanTombolTerapkan() {
    const tombol = el('tombolEfek');
    if (!tombol) return;
    tombol.textContent = '';
    const terap = buat('button', 'utama', state.sudah ? 'Terapkan ulang' : 'Terapkan');
    terap.addEventListener('click', terapkan);
    const selesai = buat('button', '', 'Selesai');
    selesai.addEventListener('click', tutupEfek);
    tombol.appendChild(terap);
    tombol.appendChild(selesai);
  }

  function tutupEfek() {
    state.efek = null;
    el('parameter').hidden = true;
    el('parameter').textContent = '';
    el('cari').focus();
  }

  // ---- Memasang efek ----

  function stempel() {
    const d = new Date();
    const dua = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${dua(d.getMonth() + 1)}${dua(d.getDate())}-${dua(d.getHours())}${dua(d.getMinutes())}${dua(d.getSeconds())}-${String(d.getMilliseconds()).padStart(3, '0')}`;
  }

  // Gambar PNG untuk efek teks dibuat di panel, lalu dikirim ke host sebagai base64.
  async function buatAset(efek, v, konteks) {
    const aset = { cap: stempel() };
    const { lebar, tinggi } = konteks.seq;
    const g = state.gaya;
    let tata = null;
    if (efek.id === 'teks-dramatis' && String(v.teks || '').trim()) tata = { jenis: 'dramatis', teks: v.teks };
    if (efek.id === 'kartu-bab' && String(v.judul || '').trim()) tata = { jenis: 'bab', kecil: v.kecil, judul: v.judul };
    if (efek.id === 'freeze-nama' && String(v.nama || '').trim()) tata = { jenis: 'nama', teks: v.nama };
    if (!tata) return aset;
    const hasil = gambarTeks.tataTeks(Object.assign({ lebar, tinggi, gaya: g }, tata));
    const png = await gambarTeks.renderPng(hasil, lebar, tinggi);
    if (efek.id === 'freeze-nama') aset.pngNama = png;
    else aset.pngTeks = png;
    return aset;
  }

  // Host dimuat ulang oleh panel (path ekstensi dari CEP). Gagal -> dicoba lagi di panggilan berikutnya.
  let janjiHost = null;
  function hostSiap() {
    if (!janjiHost) {
      janjiHost = jembatan.muatHost().then((r) => {
        if (!r.ok) janjiHost = null;
        return r;
      });
    }
    return janjiHost;
  }

  async function terapkan() {
    if (!state.efek) return;
    if (state.sibuk) {
      state.antre = true;
      return;
    }
    state.sibuk = true;
    const efek = state.efek;
    status(`Memasang ${efek.nama}…`, '');
    try {
      const host = await hostSiap();
      if (!host.ok) {
        status(host.pesan, 'galat');
        return;
      }
      const konteks = await jembatan.panggil('konteks');
      if (!konteks.ok) {
        status(konteks.pesan, 'galat');
        return;
      }
      const aset = await buatAset(efek, state.nilai, konteks);
      const r = rencana.rencanakan(efek.id, state.nilai, konteks, state.gaya, aset);
      if (!r.ok) {
        status(r.pesan, 'galat');
        return;
      }
      const hasil = await jembatan.panggil('jalankan', r.langkah);
      if (hasil.ok) {
        const ulang = state.sudah && !live() ? ' Terapkan ulang menambah salinan baru; batalkan yang lama dengan Ctrl+Z bila perlu.' : '';
        status(`✓ ${r.ringkas}. Untuk membatalkan: Ctrl+Z ×${hasil.undo}.${ulang}`, 'ok');
        if (!state.sudah) catatPakai(efek.id);
        state.sudah = true;
        tampilkanTombolTerapkan();
      } else {
        const undo = hasil.undo ? ` Sudah ada ${hasil.undo} perubahan; batalkan dengan Ctrl+Z ×${hasil.undo}.` : '';
        status(`${hasil.pesan}${undo}`, 'galat');
      }
    } catch (e) {
      status(`Terjadi kesalahan di panel: ${e.message || e}`, 'galat');
    } finally {
      state.sibuk = false;
      if (state.antre) {
        state.antre = false;
        terapkan();
      }
    }
  }

  // ---- Gaya channel ----

  const ISIAN_GAYA = [
    ['fontJudul', 'Font judul', 'teks'],
    ['beratJudul', 'Ketebalan judul', 'angka'],
    ['ukuranDramatis', 'Ukuran teks dramatis', 'angka'],
    ['ukuranBab', 'Ukuran judul bab', 'angka'],
    ['fontKecil', 'Font kecil', 'teks'],
    ['ukuranKecil', 'Ukuran teks kecil', 'angka'],
    ['spasiKecil', 'Spasi huruf kecil (em)', 'angka'],
    ['warna', 'Warna teks', 'warna'],
    ['frameMuncul', 'Muncul (frame)', 'angka'],
    ['durasi.dramatis', 'Durasi teks dramatis (dtk)', 'angka'],
    ['durasi.bab', 'Durasi kartu bab (dtk)', 'angka'],
    ['durasi.freeze', 'Durasi freeze (dtk)', 'angka'],
    ['lumetri.suhu', 'Hangat-Redup: Temperature', 'angka'],
    ['lumetri.eksposur', 'Hangat-Redup: Exposure', 'angka'],
    ['lumetri.kontras', 'Hangat-Redup: Contrast', 'angka'],
    ['lumetri.saturasi', 'Hangat-Redup: Saturation', 'angka'],
    ['lumetri.vignette', 'Hangat-Redup: Vignette', 'angka'],
    ['fileDebu', 'File debu', 'file'],
    ['fileGrain', 'File grain', 'file'],
    ['blend.overlay', 'Indeks blend Overlay', 'indeks'],
    ['blend.screen', 'Indeks blend Screen', 'indeks'],
  ];

  const ambilNilai = (obj, kunci) => kunci.split('.').reduce((o, k) => o[k], obj);
  function aturNilai(obj, kunci, nilai) {
    const bagian = kunci.split('.');
    const akhir = bagian.pop();
    bagian.reduce((o, k) => o[k], obj)[akhir] = nilai;
  }
  const idIsian = (kunci) => `gaya-${kunci.replace('.', '-')}`;

  function tampilkanFormGaya() {
    const form = el('formGaya');
    form.textContent = '';
    for (const [kunci, label, jenis] of ISIAN_GAYA) {
      const baris = buat('div', 'isian');
      const lbl = buat('label', '', label);
      lbl.htmlFor = idIsian(kunci);
      baris.appendChild(lbl);
      const input = buat('input');
      input.id = idIsian(kunci);
      const v = ambilNilai(state.gaya, kunci);
      input.type = jenis === 'angka' || jenis === 'indeks' ? 'number' : 'text';
      if (jenis === 'angka') input.step = 'any';
      input.value = v === null ? '' : v;
      if (jenis === 'indeks') input.placeholder = 'belum diketahui';
      if (jenis === 'file') {
        const gabung = buat('div', 'gabung');
        const tombol = buat('button', '', 'Pilih…');
        tombol.addEventListener('click', async () => {
          const host = await hostSiap();
          if (!host.ok) {
            status(host.pesan, 'galat');
            return;
          }
          const r = await jembatan.panggil('pilihFile', `Pilih ${label.toLowerCase()}`);
          if (r.ok && r.path) input.value = r.path;
          else if (!r.ok) status(r.pesan, 'galat');
        });
        gabung.appendChild(input);
        gabung.appendChild(tombol);
        baris.appendChild(gabung);
      } else {
        baris.appendChild(input);
      }
      form.appendChild(baris);
    }
    const catatan = buat('div', 'peringatan');
    catatan.id = 'catatanFont';
    form.appendChild(catatan);
    periksaFont();
  }

  function bacaFormGaya() {
    const g = JSON.parse(JSON.stringify(state.gaya));
    for (const [kunci, , jenis] of ISIAN_GAYA) {
      const mentah = el(idIsian(kunci)).value.trim();
      let v = mentah;
      if (jenis === 'angka') v = mentah === '' ? NaN : Number(mentah);
      if (jenis === 'indeks') v = mentah === '' ? null : Number(mentah);
      aturNilai(g, kunci, v);
    }
    return g;
  }

  function periksaFont() {
    const catatan = el('catatanFont');
    if (!catatan) return;
    const hilang = [state.gaya.fontJudul, state.gaya.fontKecil].filter((f) => !gambarTeks.fontTerpasang(f));
    catatan.textContent = hilang.length
      ? `Font belum terpasang di Windows: ${hilang.join(', ')}. Teks akan memakai font cadangan.`
      : '';
  }

  function simpanGaya(g) {
    const r = Gaya.simpan(localStorage, g);
    if (!r.ok) {
      status(r.pesan, 'galat');
      return;
    }
    state.gaya = g;
    tampilkanFormGaya();
    status('Gaya channel disimpan.', 'ok');
  }

  // ---- Alat bantu ----

  async function jalankanAlat(nama) {
    el('hasilAlat').value = 'Sedang membaca…';
    const host = await hostSiap();
    el('hasilAlat').value = host.ok ? await jembatan.panggilTeks(nama) : host.pesan;
  }

  function pasang() {
    el('cari').addEventListener('input', saatMengetik);
    el('cari').addEventListener('keydown', tombolCari);
    document.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey && ev.shiftKey && ev.code === 'Space') {
        ev.preventDefault();
        el('cari').focus();
        el('cari').select();
      }
    });
    el('tombolGaya').addEventListener('click', () => {
      const sec = el('pengaturan');
      sec.hidden = !sec.hidden;
      if (!sec.hidden) tampilkanFormGaya();
    });
    el('simpanGaya').addEventListener('click', () => simpanGaya(bacaFormGaya()));
    el('bawaanGaya').addEventListener('click', () => simpanGaya(JSON.parse(JSON.stringify(Gaya.GAYA_BAWAAN))));
    el('eksporGaya').addEventListener('click', () => {
      el('gayaJson').value = Gaya.eksporJson(state.gaya);
      el('gayaJson').select();
      status('Salin teks JSON di bawah untuk cadangan.', '');
    });
    el('imporGaya').addEventListener('click', () => {
      const r = Gaya.imporJson(el('gayaJson').value);
      if (r.ok) simpanGaya(r.gaya);
      else status(r.pesan, 'galat');
    });
    el('tombolCek').addEventListener('click', () => jalankanAlat('cek'));
    el('tombolDump').addEventListener('click', () => jalankanAlat('dump'));
    status('Ketik nama efek, misalnya: zoom, blur, teks, warna.', '');
    el('cari').focus();
    hostSiap().then((r) => {
      if (!r.ok) status(r.pesan, 'galat');
    });
  }

  pasang();
})();
