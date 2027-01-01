'use strict';
// Ask Wingman: a talk about this PC. The answers are made in lib/talk.js. Everything is written as plain text, and nothing starts without a press.
let askLog = [], askBusy = false, askText = '', askVoice = false;
const SPEECH = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
const askStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Windows has voices of its own. Only those that work on the PC are used, so nothing is sent away to be read.
function askSpeak(r) { if (!askVoice || !SPEECH) return; SPEECH.cancel(); const t = r.parts.map((x) => (x.k === 'p' ? x.text : x.k === 'list' ? x.items.join('. ') : x.k === 'rows' ? x.rows.map((y) => y.join(': ')).join('. ') : x.k === 'step' ? `${x.title}. ${x.steps.join(' ')}` : '')).filter(Boolean).join(' '), v = SPEECH.getVoices().find((x) => x.localService && /^en/i.test(x.lang)); if (!v) return toast('Windows has no English voice installed'); const u = new SpeechSynthesisUtterance(t.slice(0, 1500)); u.voice = v; return SPEECH.speak(u); }
function askRepair(run, out) {
  const d = dialogOf(run.name, h('p', { style: 'margin-top:8px' }, run.about), h('ul', { cls: 'fxinfo' }, h('li', null, `It takes ${run.time.toLowerCase()}.`), run.admin && h('li', null, 'Windows asks you to approve it.'), run.back && h('li', null, run.back), run.id === 'network' && h('li', null, 'You need to restart when it is done.')), h('div', { cls: 'row', style: 'margin-top:18px' }, h('button', { cls: 'btn', onclick: async () => { d.close(); out.textContent = `Working on it. This takes ${run.time.toLowerCase()}.`; let r; try { r = await call('repair', run.id); } catch (e) { r = { good: false, text: e.message }; } out.className = r.good ? 't-good' : 't-warn'; out.textContent = r.text; } }, 'Do it'), h('button', { cls: 'btn quiet', onclick: () => d.close() }, 'Not now')));
}
function askPart(x) {
  if (x.k === 'p') return h('p', null, x.text); if (x.k === 'note') return h('p', { cls: 'small soft' }, x.text); if (x.k === 'list') return h('ul', null, x.items.map((t) => h('li', null, t))); if (x.k === 'acts') return h('div', { cls: 'row' }, x.acts.map((a) => doAct(a, false)));
  if (x.k === 'rows') return h('dl', { cls: 'askrows' }, x.rows.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)])); if (x.k === 'person') return h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => ticketBox('problem', x.name, x.tried) }, 'Ask a person'));
  if (x.k === 'step') { const out = h('p', { role: 'status' }); return h('div', { cls: 'askstep' }, h('h3', null, x.title), x.why && h('p', { cls: 'small' }, h('b', null, 'Why this one: '), x.why), x.steps.length > 1 ? steps(x) : h('p', null, x.steps[0]), (x.run || x.acts.length > 0) && h('div', { cls: 'row' }, x.run && h('button', { cls: 'btn', onclick: () => askRepair(x.run, out) }, 'Fix it for me'), x.acts.map((a) => doAct(a, !x.run))), out); }
  return null;
}
function askBubble(m) { return m.who === 'me' ? h('div', { cls: 'askme' }, h('p', null, m.text)) : h('div', { cls: 'askhim' }, h('img', { src: 'icon.png', alt: '', width: 34, height: 34 }), h('div', null, h('span', { cls: 'sr' }, 'Wingman says: '), m.r.parts.map(askPart))); }
function askDraw(back) {
  const log = $('#asklog'); if (!log) return; log.replaceChildren(...askLog.map(askBubble), askBusy && h('div', { cls: 'askhim' }, h('img', { src: 'icon.png', alt: '', width: 34, height: 34 }), h('div', { cls: 'askdots', 'aria-label': 'Wingman is thinking' }, h('i'), h('i'), h('i')))); for (const x of [...log.childNodes]) if (x.nodeType === 3) x.remove();
  const last = askLog[askLog.length - 1], c = $('#askchips'); c.replaceChildren(...((!askBusy && last && last.r && last.r.chips) || []).map((t) => h('button', { onclick: () => askSay(t) }, t)));
  if (!back) { const e = log.lastElementChild; if (e) e.scrollIntoView({ block: last && last.who === 'him' && e.offsetHeight > main.clientHeight - 190 ? 'start' : 'end', behavior: askStill() ? 'auto' : 'smooth' }); }
}
async function askSay(text) {
  text = String(text || '').trim(); if (!text || askBusy) return; askLog.push({ who: 'me', text }); askBusy = true; askText = ''; const i = $('#askin'); if (i) i.value = ''; askDraw();
  let r; try { r = await call('ask-say', text); } catch (e) { r = { parts: [{ k: 'p', text: e.message }] }; } askBusy = false; askLog.push({ who: 'him', r }); if (askLog.length > 80) askLog.splice(0, askLog.length - 80); askDraw(); askSpeak(r); const j = $('#askin'); if (j) j.focus({ preventScroll: true });
}
const askOpen = (text) => { show('ask'); if (text) askSay(text); };
function askPage() {
  const i = h('input', { id: 'askin', type: 'text', maxlength: 400, value: askText, placeholder: 'Can I run Elden Ring?', 'aria-label': 'Ask Wingman', autocomplete: 'off', oninput: (e) => { askText = e.target.value; } });
  if (!askLog.length) call('ask-new').then((r) => { if (!askLog.length) { askLog = [{ who: 'him', r }]; askDraw(true); } }).catch(() => {}); setTimeout(() => { askDraw(askLog.length < 3); if ($('#askin')) $('#askin').focus({ preventScroll: true }); }, 0);
  return [head('Ask Wingman', 'Talk about your PC, your games or something that is broken. It runs on this PC and works without internet.', h('div', { cls: 'row' }, SPEECH && h('button', { cls: 'btn quiet', 'aria-pressed': String(askVoice), onclick: (e) => { askVoice = !askVoice; if (!askVoice) SPEECH.cancel(); e.currentTarget.setAttribute('aria-pressed', String(askVoice)); e.currentTarget.textContent = askVoice ? 'Stop reading aloud' : 'Read answers aloud'; } }, askVoice ? 'Stop reading aloud' : 'Read answers aloud'), h('button', { cls: 'btn quiet', onclick: () => { askLog = []; if (SPEECH) SPEECH.cancel(); render(); } }, 'Start over'))),
    h('div', { id: 'asklog', cls: 'asklog', role: 'log', 'aria-live': 'polite', 'aria-label': 'Your talk with Wingman' }), h('div', { cls: 'askbar' }, h('div', { id: 'askchips', cls: 'chips fxchips', role: 'group', 'aria-label': 'Quick replies' }), h('form', { cls: 'fxask', onsubmit: (e) => { e.preventDefault(); askSay(i.value); } }, i, h('button', { cls: 'btn' }, 'Ask')), h('p', { cls: 'small soft' }, 'Wingman answers from your scan and from checked advice. It forgets everything when you close RigWingman.'))];
}
