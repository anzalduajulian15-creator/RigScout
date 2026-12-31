'use strict';
// Put your affiliate codes here. While a code is empty the links are ordinary ones and the notice stays hidden.
const TAGS = { amazon: '' };
const POPULAR = ['GeForce RTX 5060', 'GeForce RTX 5070', 'GeForce RTX 5070 Ti', 'Radeon RX 9060 XT', 'Radeon RX 9070 XT', 'Ryzen 5 9600X', 'Ryzen 7 9800X3D', 'Core Ultra 7 265K', '32GB DDR5 6000', '2TB NVMe SSD', '750W Gold power supply', '1440p 180Hz monitor'];
const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const stores = (q) => [['Amazon', 'https://www.amazon.com/s?' + new URLSearchParams({ k: q, ...(TAGS.amazon ? { tag: TAGS.amazon } : {}) })], ['Newegg', 'https://www.newegg.com/p/pl?' + new URLSearchParams({ d: q })], ['Best Buy', 'https://www.bestbuy.com/site/searchpage.jsp?' + new URLSearchParams({ st: q })], ['PCPartPicker', 'https://pcpartpicker.com/search/?' + new URLSearchParams({ q })]];
function row(q) { const d = el('div', 'part'), l = el('div', 'links'); d.append(el('h3', '', q)); for (const [n, u] of stores(q)) { const a = el('a', '', n); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer' + (n === 'Amazon' && TAGS.amazon ? ' sponsored' : ''); l.append(a); } d.append(l); return d; }
function show(q) { q = String(q || '').replace(/[^\w\s.+\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); $('q').value = q; $('found').replaceChildren(...(q ? [row(q)] : [])); }
$('f').addEventListener('submit', (e) => { e.preventDefault(); show($('q').value); });
$('list').append(...POPULAR.map(row)); $('notice').hidden = !Object.values(TAGS).some(Boolean); show(new URLSearchParams(location.search).get('q'));
