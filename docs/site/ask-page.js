'use strict';
// The chat itself. Everything is written as plain text, so nothing typed or answered can become code.
(() => {
const $ = (i) => document.getElementById(i), el = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k.filter((x) => x != null && x !== false)); return e; }, log = $('log'), box = $('q'), APP = 'https://github.com/anzalduajulian15-creator/RigScout/releases/latest/download/RigWingman-Setup.exe';
let w = null, n = 0, ready = false; const wait = new Map(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const him = (...k) => { const e = el('div', 'him', Object.assign(el('img'), { src: 'site/icon.png', alt: '', width: 36, height: 36 }), el('div', '', el('span', 'sr', 'Wingman says: '), ...k)); return e; }, see = (e) => e.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
function start() { if (w) return; w = new Worker('site/ask-brain.js'); $('load').hidden = false; w.onmessage = ({ data: m }) => { if (m.t === 'got') { $('bar').value = m.part; return; } if (m.t === 'ready') { ready = true; $('load').hidden = true; return; } const e = wait.get(m.id); $('load').hidden = true; if (m.t === 'failed') { w.terminate(); w = null; if (e) e.replaceWith(him(el('p', '', m.why))); wait.delete(m.id); return; } ready = true; if (e) { wait.delete(m.id); const b = draw(m.r); e.replaceWith(b); see(b); } }; w.onerror = () => { $('load').hidden = true; for (const e of wait.values()) e.replaceWith(him(el('p', '', 'This browser cannot run Wingman. Try the newest Chrome, Edge, Firefox or Safari.'))); wait.clear(); }; w.postMessage({ t: 'load' }); }
// People in the US read Fahrenheit.
const warm = (t) => (/^en-US/.test(navigator.language) ? t.replace(/(\d+)\u00b0C/g, (_, n) => `${Math.round(n * 9 / 5 + 32)}\u00b0F`) : t);
function draw(r) {
  const parts = r.text.flatMap((t) => (t.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?:]+["']?\s*/g) || [t]).reduce((l, s) => { const k = l.length - 1; if (k >= 0 && l[k].length < 170) l[k] += s; else l.push(s); return l; }, [])).map((t) => el('p', '', warm(t.trim()))); if (r.steps) { const o = el('ol'); for (const [t, s] of r.steps) o.append(el('li', '', el('b', '', t), ' ' + warm(s))); parts.push(o); }
  const acts = el('div', 'acts'); if (r.link) acts.append(Object.assign(el('a', 'btn quiet', r.link[1]), { href: r.link[0] })); if (r.app) acts.append(Object.assign(el('a', 'link', 'Get it done in the free app'), { href: APP })); if (acts.firstChild) parts.push(acts); if (r.next && r.next.length) parts.push(chips(r.next)); return him(...parts);
}
const chips = (l) => el('div', 'chips', ...l.map((t) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => say(t); return b; }));
function say(t) { t = String(t || '').trim().slice(0, 300); if (!t) return; start(); for (const c of log.querySelectorAll('.chips')) c.remove(); log.append(el('div', 'me', el('p', '', t))); const e = him(el('p', 'soft', ready ? 'Thinking' : 'Waking up. The first answer takes a moment.')); log.append(e); see(e); wait.set(++n, e); w.postMessage({ t: 'ask', id: n, text: t }); box.value = ''; while (log.children.length > 80) log.firstChild.remove(); }
$('form').addEventListener('submit', (e) => { e.preventDefault(); say(box.value); }); for (const b of document.querySelectorAll('#ideas button')) b.addEventListener('click', () => say(b.textContent));
// A question from the front page comes behind a #, which browsers never send to a server.
let first = ''; try { first = decodeURIComponent(location.hash.slice(1)).slice(0, 300); } catch { /* not text */ } if (first) { history.replaceState(null, '', location.pathname); say(first); }
})();
