'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { skripPanggil, panggil, panggilTeks, folderHost, muatHost } = require('../panel/js/jembatan.js');

test('skrip_aman_untuk_teks_aneh', () => {
  const arg = { teks: 'a"b\\c\nd 😀 </script> é    ', angka: [1, -2.5], kosong: null };
  const skrip = skripPanggil('jalankan', arg);
  assert.ok(/^[\x20-\x7e]*$/.test(skrip), 'skrip hanya ASCII');
  assert.ok(skrip.includes('KE.jalankan('));
  let diterima;
  new Function('KE', `return ${skrip}`)({ jalankan: (x) => { diterima = x; } });
  assert.deepEqual(diterima, arg);
});

test('skrip_tanpa_argumen', () => {
  assert.ok(skripPanggil('konteks').includes('KE.konteks()'));
  assert.equal(new Function('KE', `return ${skripPanggil('konteks')}`)({ konteks: () => 'x' }), 'x');
});

test('nama_fungsi_dibatasi', () => {
  assert.throws(() => skripPanggil('konteks();app.quit'), /nama/);
});

test('panggil_parse_json', async () => {
  const evalScript = (skrip, cb) => cb('{"ok":true,"x":[1,2]}');
  assert.deepEqual(await panggil('konteks', undefined, evalScript), { ok: true, x: [1, 2] });
});

test('balasan_rusak', async () => {
  for (const balasan of ['EvalScript error.', '{rusak', '', undefined]) {
    const r = await panggil('konteks', undefined, (s, cb) => cb(balasan));
    assert.deepEqual(r, { ok: false, pesan: 'Skrip Premiere gagal dijalankan.' }, String(balasan));
  }
});

test('panggil_teks', async () => {
  assert.equal(await panggilTeks('cek', (s, cb) => cb('=== hasil ===')), '=== hasil ===');
  assert.equal(await panggilTeks('cek', (s, cb) => cb('EvalScript error.')), 'Skrip Premiere gagal dijalankan.');
});

test('galat_host_jadi_pesan', async () => {
  const r = await panggil('konteks', undefined, (s, cb) => cb('KE_GALAT:TypeError: KE.konteks is not a function'));
  assert.deepEqual(r, { ok: false, pesan: 'Skrip Premiere galat: TypeError: KE.konteks is not a function' });
  assert.equal(await panggilTeks('cek', (s, cb) => cb('KE_GALAT:x')), 'Skrip Premiere galat: x');
});

test('folder_host_dari_path_ekstensi', () => {
  assert.equal(folderHost('file:///C:/Users/a%20b/AppData/Roaming/Adobe/CEP/extensions/ketik-efek'),
    'C:/Users/a b/AppData/Roaming/Adobe/CEP/extensions/ketik-efek/host');
  assert.equal(folderHost('C:\\Users\\x\\ketik-efek'), 'C:/Users/x/ketik-efek/host');
  assert.equal(folderHost('file:///Users/x/ketik-efek/'), '/Users/x/ketik-efek/host');
});

test('muat_host_berhasil_dan_gagal', async () => {
  let skrip;
  const sp = () => 'file:///C:/ext';
  assert.deepEqual(await muatHost((s, cb) => { skrip = s; cb('ok'); }, sp), { ok: true });
  assert.ok(skrip.includes('"C:/ext/host"'));
  assert.ok(/^[\x20-\x7e]*$/.test(skrip));
  assert.deepEqual(await muatHost((s, cb) => cb('KE_GALAT:Error: rusak'), sp),
    { ok: false, pesan: 'Skrip host gagal dimuat: Error: rusak' });
  assert.deepEqual(await muatHost((s, cb) => cb('EvalScript error.'), sp),
    { ok: false, pesan: 'Skrip host gagal dimuat: EvalScript error.' });
});
