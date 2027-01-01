'use strict';
async function fill(d) {
  const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }, top = Math.max(1, ...Object.values(d.a.fps), ...Object.values(d.b.fps));
  $('title').textContent = d.title; $('foot').textContent = d.url; const g = Math.round((d.b.fps[d.res] / Math.max(1, d.a.fps[d.res]) - 1) * 100); $('up').textContent = g > 0 ? `+${g}% frames` : '';
  for (const [id, x, old] of [['a', d.a, null], ['b', d.b, d.a]]) {
    const box = $(id); box.append(el('h2', '', id === 'a' ? 'Before' : 'After'), el('div', 'pts', x.points)); for (const [k, t] of [['gpu', x.gpu], ['cpu', x.cpu], ['ram', `${x.ram} GB memory`]]) box.append(el('div', 'p' + (old && old[k] !== x[k] ? ' new' : ''), t));
    const f = el('div', 'fps'); for (const [n, v] of Object.entries(x.fps)) { const r = el('div'), i = el('i'); i.style.width = `${Math.max(2, v / top * 100)}%`; r.append(el('span', '', n), i, el('b', '', `~${v} fps`)); f.append(r); } box.append(f);
  }
  await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true;
}
