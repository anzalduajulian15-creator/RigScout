(() => { 'use strict';
const $ = (id) => document.getElementById(id), el = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k.filter((x) => x != null)); return e; }, lap = () => document.querySelector('[name=kind]:checked').value === 'lap';
const NOTE = { run: 'RigWingman does this one for you with one press', app: 'The RigWingman app helps with this one' };
function card(id) { const p = FIX.LIST.find((x) => x.id === id), d = el('div', 'panel', el('h2', '', p.name)); d.firstChild.style.marginTop = 0; d.append(el('ol', 'fixes', ...FIX.forSite(p, lap()).map((f) => el('li', '', el('h3', '', f.title), ...f.steps.map((s) => el('p', '', s)), f.note ? el('span', 'tag', NOTE[f.note]) : null)))); return d; }
function look(text, chosen) {
  const t = String(text || '').trim().slice(0, 120); $('q').value = t; if (!t) return $('out').replaceChildren(); const hits = FIX.match(t, lap());
  if (!hits.length) return $('out').replaceChildren(el('div', 'panel', el('p', '', 'That one is not in the list yet. Try other words, or say which part it is about, such as sound, screen, Wi-Fi or a game.')));
  const now = hits.find((x) => x.id === chosen) || hits[0], row = el('div', 'chips hits', ...hits.map((x) => { const b = el('button', '', x.name); b.type = 'button'; b.setAttribute('aria-pressed', String(x === now)); b.onclick = () => look(t, x.id); return b; }));
  $('out').replaceChildren(...(hits.length > 1 ? [el('p', 'soft', 'Is it one of these?'), row] : []), card(now.id));
}
const fromLink = () => { let t = ''; try { t = decodeURIComponent(location.hash.slice(1)); } catch { /* a broken link is the same as no words */ } look(t); };
$('f').addEventListener('submit', (e) => { e.preventDefault(); look($('q').value); }); for (const r of document.querySelectorAll('[name=kind]')) r.addEventListener('change', () => look($('q').value)); addEventListener('hashchange', fromLink); fromLink();
})();
