'use strict';
async function fill(d) {
  const $ = (id) => document.getElementById(id), box = document.querySelector('.in');
  const img = (n, x, y, w, h, r) => { const i = new Image(); i.src = `art/${n}.webp`; Object.assign(i.style, { left: x / 7.2 + '%', top: y / 5.4 + '%', width: w / 7.2 + '%', height: h / 5.4 + '%', transform: r ? `rotate(${r}deg)` : '' }); box.append(i); return i; };
  img('rig', 0, 0, 720, 540); for (const i of d.sticks) img('ram', 309 + i * 34, 53, 26, 212);
  [['pink', 96, 8], ['violet', 270, 31], ['cyan', 444, 50]].forEach(([c, y, r]) => img('fan-' + c, 544, y - 78, 156, 156, r)); [96, 260, 424].forEach((x, k) => img('gpufan', x - 62, 305, 124, 124, k * 11));
  $('pts').textContent = d.points; $('tiersub').textContent = 'RigWingman score, out of 1,000'; $('tier').textContent = d.tier;
  for (const [c, t] of d.parts) { const p = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b'); p.className = 'p'; i.style.background = c; b.textContent = t; p.append(i, b); $('parts').append(p); }
  for (const [n, v] of d.fps) { const x = document.createElement('div'), b = document.createElement('b'); b.textContent = '~' + v; x.append(b, `fps at ${n}`); $('fps').append(x); }
  $('games').textContent = d.games; $('url').textContent = d.url;
  await Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true;
}
