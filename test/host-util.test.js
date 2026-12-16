'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buatPremiere, muatHost } = require('./fakes/premiere.js');

const ctx = muatHost(buatPremiere({}));

test('json_bolak_balik', () => {
  const obj = {
    teks: 'kutip "x" \\ \n\t 😀 é',
    angka: [-1.5, 0, 3e-7, 1200],
    kosong: null,
    benar: true,
    sarang: { a: [[1, 2], { b: 'c' }], d: [] },
  };
  assert.deepEqual(JSON.parse(ctx.keJson(obj)), obj);
});

test('json_ascii_saja_dan_bukan_angka', () => {
  const s = ctx.keJson({ t: 'é\u2028', n: NaN, i: Infinity, u: undefined });
  assert.ok(/^[\x20-\x7e]*$/.test(s), s);
  assert.deepEqual(JSON.parse(s), { t: 'é\u2028', n: null, i: null });
});

test('base64', () => {
  const b = ctx.keBase64Decode('iVBORw0KGgo=');
  assert.deepEqual([...b].map((c) => c.charCodeAt(0)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const panjang = Buffer.from(Array.from({ length: 256 }, (_, i) => i)).toString('base64');
  assert.deepEqual([...ctx.keBase64Decode(panjang)].map((c) => c.charCodeAt(0)), Array.from({ length: 256 }, (_, i) => i));
  assert.equal(ctx.keBase64Decode('QQ=='), 'A');
});

test('path_dibersihkan', () => {
  assert.equal(ctx.keBersihkanPath('\\\\?\\D:\\Ada Tapinya\\x.prproj'), 'D:\\Ada Tapinya\\x.prproj');
  assert.equal(ctx.keBersihkanPath('D:\\a.prproj'), 'D:\\a.prproj');
  assert.equal(ctx.keBersihkanPath(''), '');
});

test('host_es3', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'host'))) {
    const isi = fs.readFileSync(path.join(__dirname, '..', 'host', f), 'utf8');
    assert.ok(!/\b(let|const)\s|=>|`|JSON\./.test(isi), `${f} harus ES3 tanpa JSON`);
  }
});
