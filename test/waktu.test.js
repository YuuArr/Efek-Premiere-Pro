'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { TICKS_PER_DETIK, fpsDariTimebase, frameKeDetik, detikKeTimecode, bulatkeFrame } = require('../panel/js/waktu.js');

test('ticks', () => {
  assert.equal(TICKS_PER_DETIK, 254016000000);
});

test('fps_24', () => {
  assert.equal(fpsDariTimebase('10584000000'), 24);
  assert.equal(fpsDariTimebase(10584000000), 24);
});

test('fps_pecahan', () => {
  assert.equal(fpsDariTimebase(8475667200), 29.97);
  assert.equal(fpsDariTimebase(10594584000), 23.976);
  assert.equal(fpsDariTimebase(10160640000), 25);
});

test('fps_tidak_valid', () => {
  assert.throws(() => fpsDariTimebase('0'), /timebase/);
  assert.throws(() => fpsDariTimebase('abc'), /timebase/);
});

test('frame_ke_detik', () => {
  assert.equal(frameKeDetik(12, 24), 0.5);
  assert.equal(frameKeDetik(0, 25), 0);
});

test('timecode_12_frame', () => {
  assert.equal(detikKeTimecode(0.5, 24), '00:00:00:12');
});

test('timecode_jam', () => {
  assert.equal(detikKeTimecode(3725, 25), '01:02:05:00');
});

test('timecode_2997_basis_30', () => {
  assert.equal(detikKeTimecode(1, 29.97), '00:00:01:00');
  assert.equal(detikKeTimecode(29 / 29.97, 29.97), '00:00:00:29');
  assert.equal(detikKeTimecode(4 / 24, 23.976), '00:00:00:04');
});

test('timecode_negatif_jadi_nol', () => {
  assert.equal(detikKeTimecode(-2, 24), '00:00:00:00');
});

test('bulat_ke_frame', () => {
  assert.equal(bulatkeFrame(1.01, 24), 1);
  assert.equal(bulatkeFrame(0.53, 24), 0.5416666666666666);
});
