'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buatPremiere, muatHost } = require('./fakes/premiere.js');

test('cek_selalu_selesai', () => {
  const ctx = muatHost(buatPremiere({ video: [[{ mulai: 0, akhir: 5 }]], pilih: [['v', 0, 0]] }));
  const teks = ctx.KE.cek();
  assert.match(teks, /=== Ketik Efek - hasil cek ===/);
  assert.match(teks, /=== selesai ===/);
  assert.match(teks, /\[OK\] Efek 'Lumetri Color'/);
});

test('dump_komponen_klip_pilihan', () => {
  const ctx = muatHost(buatPremiere({ video: [[{ mulai: 0, akhir: 5, nama: 'a.mp4' }]], pilih: [['v', 0, 0]] }));
  const teks = ctx.KE.dump();
  assert.match(teks, /a\.mp4/);
  assert.match(teks, /Motion/);
  assert.match(teks, /Blend Mode/);
});

test('dump_tanpa_pilihan', () => {
  const ctx = muatHost(buatPremiere({ video: [[{ mulai: 0, akhir: 5 }]] }));
  assert.match(ctx.KE.dump(), /Pilih klip/);
});
