'use strict';
// The support link and the news on the front page.
fetch('https://raw.githubusercontent.com/anzalduajulian15-creator/RigScout/main/support.json').then((r) => r.json()).then(({ url }) => { if (/^https:\/\/(ko-fi\.com|buymeacoffee\.com|github\.com\/sponsors)\/[\w-]{1,60}$/.test(url)) { const a = document.getElementById('chip'); a.href = url; a.hidden = false; } }).catch(() => {});
fetch('updates.json').then((r) => r.json()).then((list) => { const box = document.getElementById('notes'), el = (t, x) => { const e = document.createElement(t); e.textContent = x; return e; }; for (const x of list.slice(0, 4)) { const a = document.createElement('article'), d = el('time', new Date(x.date + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })); d.dateTime = x.date; a.append(el('h3', x.title), d, el('p', x.text)); box.append(a); } document.getElementById('new').hidden = !list.length; }).catch(() => {});
// Try a background. Only the scenes on the page can be picked.
for (const b of document.querySelectorAll('[data-scene]')) b.addEventListener('click', () => { document.getElementById('art').src = `site/scenes/${b.dataset.scene}.svg`; for (const x of document.querySelectorAll('[data-scene]')) x.setAttribute('aria-pressed', String(x === b)); });
// Words typed here go to the fixer page behind a #, which browsers never send to a server.
const ask = (q) => { location.href = 'fix.html#' + encodeURIComponent(q.trim().slice(0, 120)); };
document.getElementById('ask').addEventListener('submit', (e) => { e.preventDefault(); ask(document.getElementById('askq').value); }); for (const b of document.querySelectorAll('#asks button')) b.addEventListener('click', () => ask(b.textContent));
// A question for Wingman opens its page. It travels behind a #, which browsers never send to a server.
const wing = (q) => { q = q.trim().slice(0, 300); location.href = 'ask.html' + (q ? '#' + encodeURIComponent(q) : ''); };
document.getElementById('wing').addEventListener('submit', (e) => { e.preventDefault(); wing(document.getElementById('wingq').value); }); for (const b of document.querySelectorAll('#wings button')) b.addEventListener('click', () => wing(b.textContent));
