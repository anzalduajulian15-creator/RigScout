'use strict';
// Decides whether a screen that was just plugged in is a TV, and which size a game should use.
const isTv = (s) => !!(s && s.hdmi && (!s.inches || s.inches >= 27) && !/laptop|built-?in/i.test(s.name || ''));
const RES = { keep: null, hd: [1920, 1080], qhd: [2560, 1440], uhd: [3840, 2160] };
// 'best' is the biggest widescreen size the screen offers. A size it does not offer is never tried.
function sizeFor(want, sizes) {
  const l = [].concat(sizes || []).map((s) => String(s).split('x').map(Number)).filter(([w, h]) => w > 0 && h > 0); if (want === 'keep' || !l.length) return null;
  if (want === 'best') { const wide = l.filter(([w, h]) => Math.abs(w / h - 16 / 9) < .02); return (wide.length ? wide : l).sort((a, b) => b[0] * b[1] - a[0] * a[1])[0]; }
  const r = RES[want]; return r && l.some(([w, h]) => w === r[0] && h === r[1]) ? r : null;
}
const zoomFor = (height) => Math.round(Math.max(1.15, Math.min(3, height / 830)) * 100) / 100;
module.exports = { isTv, sizeFor, zoomFor, RES: Object.keys(RES).concat('best') };
