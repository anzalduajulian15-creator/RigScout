'use strict';
async function fill(d) {
  const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  // Tries each address, and settles for the plain colour if none of them has a picture.
  const pic = async (box, list) => { for (const src of list || []) { const i = new Image(); i.src = src; if (await Promise.race([i.decode().then(() => true, () => false), new Promise((r) => setTimeout(r, 4000, false))])) { box.append(i); return; } } };
  document.body.style.setProperty('--c', `var(--${d.colour})`); $('name').textContent = d.name; $('motto').textContent = d.motto; $('url').textContent = d.url; $('pic').append(el('b', '', d.name.slice(0, 1).toUpperCase()));
  for (const t of d.tiles.slice(0, 5)) { const b = el('div', 't'); b.append(el('span', '', ({ steam: 'Steam', xbox: 'Xbox' })[t.store] || t.store), el('b', '', t.value.toLocaleString('en-US')), el('span', '', t.what)); $('tiles').append(b); }
  const jobs = [pic($('back'), d.bg), pic($('pic'), d.pic ? [d.pic] : [])], C = ['cpu', 'gpu', 'board', 'disk'];
  d.top.forEach((g, i) => { const b = el('div', 'g'), c = el('div', 'cv', g.name.slice(0, 1)), w = el('div'); c.style.background = `var(--${C[i]})`; w.append(el('b', '', g.name), el('span', '', `${g.hours.toLocaleString('en-US')} hours`)); b.append(c, w); $('games').append(b); jobs.push(pic(c, g.cover)); });
  await Promise.all([document.fonts.ready, ...jobs]); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true;
}
