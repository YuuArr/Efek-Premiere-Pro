'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const baca = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('manifest_tanpa_cef_flags', () => {
  const m = baca('CSXS/manifest.xml');
  for (const kata of ['CEFCommandLine', 'enable-nodejs', 'mixed-context']) {
    assert.ok(!m.includes(kata), `manifest tidak boleh memuat ${kata}`);
  }
});

test('manifest_host_ppro_13', () => {
  const m = baca('CSXS/manifest.xml');
  assert.ok(m.includes('<Host Name="PPRO" Version="[13.0,99.9]"/>'));
  assert.ok(m.includes('<RequiredRuntime Name="CSXS" Version="9.0"/>'));
  assert.ok(m.includes('<MainPath>./panel/index.html</MainPath>'));
  assert.ok(m.includes('<ScriptPath>./host/ketikefek.jsx</ScriptPath>'));
});

test('pasang_bat_crlf_dan_registry', () => {
  const b = baca('pasang.bat');
  assert.ok(b.includes('\r\n'), 'pasang.bat harus CRLF');
  assert.ok(!/[^\r]\n/.test(b), 'semua baris pasang.bat harus CRLF');
  assert.ok(b.includes('HKCU\\Software\\Adobe\\CSXS.9'));
  assert.ok(b.includes('PlayerDebugMode'));
  assert.ok(baca('copot.bat').includes('\r\n'), 'copot.bat harus CRLF');
});
