(() => { 'use strict';
// A practice computer. Nothing typed here leaves the page or touches the visitor's PC.
const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }, btn = (t, f) => { const b = el('button', 'link', t); b.type = 'button'; b.onclick = f; return b; };
let term, log, back; const line = $('tin');
function start() { term = Learn.shell(); log = [['', 'This is a practice computer. Type help to see what works.']]; back = 0; draw(); }
function draw() { $('tlog').replaceChildren(...log.slice(-60).flatMap(([c, o, bad]) => [c && el('div', 'tc', c), o && el('pre', bad ? 'bad' : '', o)].filter(Boolean))); $('tlog').scrollTop = $('tlog').scrollHeight; $('tat').textContent = term.prompt(); const n = term.state.step, t = Learn.TASKS[n]; $('goal').replaceChildren(el('b', '', t ? `Step ${n + 1} of ${Learn.TASKS.length}: ` : 'Well done. '), t ? t[0] + ' ' : 'You can find your way around Linux now. ', t ? btn('Show me', () => { line.value = t[2]; line.focus(); }) : btn('Start over', start)); }
$('term').addEventListener('submit', (e) => { e.preventDefault(); const p = term.prompt(), v = line.value.slice(0, 200), r = term.run(v); if (r.out === '\f') log = []; else log.push([`${p} ${v}`, r.out, !r.ok]); line.value = ''; back = 0; draw(); });
line.addEventListener('keydown', (e) => { const l = term.state.past; if (e.key === 'ArrowUp' && l.length) { e.preventDefault(); back = Math.min(l.length, back + 1); line.value = l[l.length - back]; } else if (e.key === 'ArrowDown') { e.preventDefault(); back = Math.max(0, back - 1); line.value = back ? l[l.length - back] : ''; } });
start();
})();
