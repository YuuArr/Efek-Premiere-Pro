'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { skripPanggil, panggil, panggilTeks } = require('../panel/js/jembatan.js');

test('skrip_aman_untuk_teks_aneh', () => {
  const arg = { teks: 'a"b\\c\nd 😀 </script> é    ', angka: [1, -2.5], kosong: null };
  const skrip = skripPanggil('jalankan', arg);
  assert.ok(/^[\x20-\x7e]*$/.test(skrip), 'skrip hanya ASCII');
  assert.ok(skrip.startsWith('KE.jalankan('));
  let diterima;
  new Function('KE', skrip)({ jalankan: (x) => { diterima = x; } });
  assert.deepEqual(diterima, arg);
});

test('skrip_tanpa_argumen', () => {
  assert.equal(skripPanggil('konteks'), 'KE.konteks()');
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
