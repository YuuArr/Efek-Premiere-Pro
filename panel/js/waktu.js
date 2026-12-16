// Utilitas waktu: fps dari timebase Premiere, frame, dan timecode HH:MM:SS:FF (non-drop).
(function (root, buat) {
  'use strict';
  const modul = buat();
  if (typeof module === 'object' && module.exports) module.exports = modul;
  else {
    root.KE = root.KE || {};
    root.KE.waktu = modul;
  }
})(this, function () {
  'use strict';

  const TICKS_PER_DETIK = 254016000000;

  // Sequence.timebase = ticks per frame (string di ExtendScript).
  function fpsDariTimebase(timebase) {
    const ticks = Number(timebase);
    if (!isFinite(ticks) || ticks <= 0) throw new Error(`timebase tidak valid: ${timebase}`);
    return Math.round((TICKS_PER_DETIK / ticks) * 1000) / 1000;
  }

  function frameKeDetik(frame, fps) {
    return frame / fps;
  }

  function bulatkeFrame(detik, fps) {
    return Math.round(detik * fps) / fps;
  }

  const dua = (n) => (n < 10 ? '0' : '') + n;

  // Timecode non-drop: frame dihitung dengan fps asli, lalu dipecah dengan basis fps bulat (29.97 → 30).
  function detikKeTimecode(detik, fps) {
    const basis = Math.round(fps);
    const total = Math.max(0, Math.round(detik * fps));
    const ff = total % basis;
    const totalDetik = Math.floor(total / basis);
    const ss = totalDetik % 60;
    const mm = Math.floor(totalDetik / 60) % 60;
    const hh = Math.floor(totalDetik / 3600);
    return `${dua(hh)}:${dua(mm)}:${dua(ss)}:${dua(ff)}`;
  }

  return { TICKS_PER_DETIK, fpsDariTimebase, frameKeDetik, detikKeTimecode, bulatkeFrame };
});
