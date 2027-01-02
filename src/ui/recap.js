'use strict';
async function fill(d) {
  const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }, C = ['#4fe0ff', '#a3f06b', '#ffa257', '#b7a0ff'];
  const pic = async (box, list) => { for (const src of list || []) { const i = new Image(); i.src = src; if (await Promise.race([i.decode().then(() => true, () => false), new Promise((r) => setTimeout(r, 4000, false))])) { box.append(i); return; } } };
  $('who').textContent = d.year ? `${d.name}, my ${d.year} in games` : `${d.name}, last 30 days`; $('hours').textContent = d.hours; if (String(d.hours).length > 2) $('hours').className = 'wide'; $('hl').textContent = d.unit; $('type').textContent = d.type; $('url').textContent = d.url;
  const jobs = d.games.map((g, i) => { const r = el('div', 'g'), c = el('div', 'cv', g.name.slice(0, 1)), n = el('div', 'n'), b = el('div', 'bar'), f = el('i'); r.style.setProperty('--c', C[i]); f.style.width = Math.max(3, g.share * 100) + '%'; b.append(f); n.append(el('b', '', g.name), b); r.append(c, n, el('div', 'h', g.time)); $('games').append(r); return pic(c, g.cover); });
  for (const [v, t] of d.facts) { const b = el('div'); b.append(el('b', '', v), el('span', '', t)); $('facts').append(b); }
  await Promise.all([document.fonts.ready, ...jobs]); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true;
}
