// ---- 10.0: problem reports ----
// Nothing leaves the PC on its own unless the person picked "Always send". The exact words that would be sent can be read first.
const slips = { way: 'ask', list: [], sent: 0 }; let slipLater = false;
const slipLines = () => slips.list.map((x) => h('div', { cls: 'slip10l' }, h('b', null, x.what), h('div', { cls: 'small soft' }, `In ${x.where}${x.at ? `, at ${x.at}` : ''}. Happened ${x.n === 1 ? 'once' : `${x.n} times`}.`)));
async function slipSend(d) { if (await attempt(() => call('slip-send'), 'Sent. Thank you, this is how it gets better.')) { if (d) d.close(); } }
function slipBox() {
  const d = dialogOf('What would be sent', h('p', { cls: 'soft', style: 'margin:6px 0 12px' }, 'Only these lines, your RigWingman version and your Windows version. No name, no files, no account and nothing about your games.'), h('div', { cls: 'slip10s' }, slipLines()), h('p', { cls: 'small soft', style: 'margin-top:10px' }, `RigWingman ${slips.version || ''}, ${slips.windows || ''}`), h('div', { cls: 'row', style: 'margin-top:16px' }, h('button', { cls: 'btn', onclick: () => slipSend(d) }, 'Send'), h('button', { cls: 'btn quiet', onclick: async () => { await attempt(() => call('slip-drop')); d.close(); } }, 'Delete them'), h('button', { cls: 'btn quiet', onclick: () => d.close() }, 'Close')));
}
function slipBar() {
  const old = $('#slip10'), show10 = slips.way === 'ask' && slips.list.length && !slipLater && !slips.demo; if (!show10) { if (old) old.remove(); return; } if (old) return;
  document.body.append(h('div', { id: 'slip10', role: 'region', 'aria-label': 'Problem report' }, h('div', null, h('b', null, 'Something went wrong inside RigWingman.'), h('div', { cls: 'small' }, 'Want to send a short note, so it gets fixed? Nothing private is in it.')), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => slipSend() }, 'Send it'), h('button', { cls: 'btn quiet', onclick: slipBox }, 'Read it first'), h('button', { cls: 'btn quiet', onclick: () => { slipLater = true; slipBar(); } }, 'Not now'))));
}
const slipGot = (v) => { if (!v) return; Object.assign(slips, v); slipBar(); const e = $('#slipset10'); if (e) e.replaceWith(slipRow()); };
window.rig.on('slips', slipGot); setTimeout(() => call('slips').then(slipGot).catch(() => {}), 4000);
const slipTold = new Set(), slipTell = (m, s) => { m = String(m || '').slice(0, 500); if (!m || /ResizeObserver loop/.test(m) || slipTold.has(m) || slipTold.size > 30) return; slipTold.add(m); call('slip-add', { message: m, stack: String(s || '') }).catch(() => {}); };
window.addEventListener('error', (e) => slipTell(e.message, (e.error && e.error.stack) || `${String(e.filename || '').split('/').pop()}:${e.lineno}`)); window.addEventListener('unhandledrejection', (e) => { const r = e.reason || {}; slipTell(r.message || r, r.stack); });
const slipRow = () => h('div', { cls: 'setrow', id: 'slipset10' }, h('div', null, h('div', null, 'When something breaks'), h('div', { cls: 'small soft' }, slips.list.length ? h('span', null, `${slips.list.length} not sent yet. `, h('button', { cls: 'link small', onclick: slipBox }, 'Read them')) : 'A note holds the error and the version, and nothing about you or your files.')), h('div', { cls: 'seg', role: 'group', 'aria-label': 'When something breaks' }, [['ask', 'Ask me'], ['always', 'Always send'], ['never', 'Never']].map(([v, n]) => h('button', { 'aria-pressed': String(slips.way === v), onclick: async () => slipGot(await attempt(() => call('slip-way', v))) }, n))));
// The owner's list. The same problem from many PCs is one line.
async function slipAdmin() {
  const l = await attempt(() => call('c-slips')); if (!l) return; const d = dialogOf('Problems people sent', l.length ? l.map((x) => { const e = h('div', { cls: 'panel', style: '--c:var(--warn);margin-top:12px' }, h('b', { style: 'overflow-wrap:anywhere' }, x.what), h('p', { cls: 'small soft', style: 'margin:6px 0 10px' }, `Version ${x.version}, in ${x.place}, ${x.windows}. Sent ${x.reports} time${x.reports === 1 ? '' : 's'}, last ${clockOf(x.last_at)}.`), h('div', { cls: 'row' }, h('button', { cls: 'btn quiet', onclick: async () => { if (await attempt(() => call('c-slip-done', x.id), 'Marked as fixed')) e.remove(); } }, 'It is fixed'), h('button', { cls: 'btn quiet', onclick: () => attempt(() => call('copy', `${x.version} ${x.place}: ${x.what}`), 'Copied') }, 'Copy'))); return e; }) : h('p', { cls: 'soft' }, 'Nobody sent a problem. That is good news.'), h('div', { cls: 'row', style: 'margin-top:16px' }, h('button', { cls: 'btn quiet', onclick: () => d.close() }, 'Close')));
}

// ---- 10.0: what changed, and a way back ----
let chg = null, chgBusy = null; window.rig.on('changes', (v) => { chg = v; if (S.page === 'changes') render(); });
function changesPage() {
  if (!chg) call('changes').then((v) => { chg = v; if (S.page === 'changes') render(); }).catch((e) => toast(e.message)); const l = chg || [];
  const undo = async (x) => { chgBusy = x.id; render(); const r = await attempt(() => call('change-undo', x.id), 'Undone'); chgBusy = null; if (r) chg = r; render(); }, day = (t) => { const d = new Date(t).toDateString(), n = Date.now(); return d === new Date(n).toDateString() ? 'Today' : d === new Date(n - 864e5).toDateString() ? 'Yesterday' : new Date(t).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
  const row = (x) => h('div', { cls: 'chg10' + (x.undone ? ' off' : '') }, h('span', { cls: 'chg10t' }, new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })), h('div', null, h('b', null, x.what), (x.undone || x.note) && h('div', { cls: 'small soft' }, x.undone ? 'Undone' : x.note)), x.can ? h('button', { cls: 'btn quiet', disabled: chgBusy != null, 'aria-label': `Undo: ${x.what}`, onclick: () => undo(x) }, chgBusy === x.id ? 'Undoing' : 'Undo') : h('span', null));
  return [head('What changed', 'Everything RigWingman changed on this PC, newest first. Press Undo to go back to how it was.', l.length > 0 && h('button', { cls: 'btn quiet', onclick: async () => { chg = await attempt(() => call('change-clear'), 'The list is empty. Your settings stay as they are.') || chg; render(); } }, 'Clear the list')), l.length ? h('div', { cls: 'chg10s' }, [...new Set(l.map((x) => day(x.at)))].map((d) => h('section', null, h('h2', null, d), l.filter((x) => day(x.at) === d).map(row)))) : chg && h('p', { cls: 'soft' }, 'Nothing yet. When you press a button that changes Windows, a fan or a mod, it shows up here with its Undo.')];
}
// ---- 10.0: translation on this PC ----
let tongue = { mine: 'en', ready: false, has: false }; const tongueAsk = (l) => call('tongue', l).then((v) => { tongue = v; return v; }); setTimeout(() => tongueAsk().catch(() => {}), 1500); window.rig.on('brain', () => tongueAsk().catch(() => {}));
const spoken = new Map();
async function speak10(text, to) {
  if (!tongue.has) { dialogOf('Translation runs on your PC', h('p', { style: 'margin-top:8px' }, 'Wingman translates here, so nothing you read or write goes to a translation company, and it works without internet. For that it needs its full brain, a free download you get once.'), h('div', { cls: 'row', style: 'margin-top:16px' }, h('button', { cls: 'btn', onclick: (e) => { e.target.closest('dialog').close(); show('ask'); } }, 'Get the full brain'))); return null; }
  return attempt(() => call('translate', text, to));
}
// The link under a text that is in another language. Once translated, both versions stay visible.
function inMine(text, draw = (t) => t) {
  if (!Tongue.foreign(text, tongue.mine)) return null; const k = tongue.mine + text, box = h('div', { cls: 'tg10' });
  const done = (t) => box.replaceChildren(h('div', { lang: tongue.mine }, draw(t)), h('span', { cls: 'small soft' }, 'Translated on your PC')), ask = h('button', { cls: 'link small', onclick: async () => { ask.disabled = true; ask.textContent = 'Translating'; const t = await speak10(text); if (t) { spoken.set(k, t); done(t); } else { ask.disabled = false; ask.textContent = 'Translate'; } } }, 'Translate');
  if (spoken.has(k)) done(spoken.get(k)); else box.append(ask); return box;
}
const tongueList = () => Object.entries(Tongue.LANGS).map(([k, [n]]) => [k, n]);
// Write in your own language, and turn it into theirs before you send it. You always see it first.
function sayIn(t, max) {
  const s = sel({ cls: 'say10', 'aria-label': 'Write it in another language', title: 'Write it in another language', onchange: async () => { const to = s.value, v = t.value.trim(); s.value = ''; if (!to) return; if (!v) { toast('Write your message first, then pick the language.'); t.focus(); return; } s.disabled = t.disabled = true; const r = await speak10(v, to); s.disabled = t.disabled = false; if (r) { t.value = r.slice(0, max); toast('Read it over, then press Send.'); } t.focus(); } }, [['', 'Say it in'], ...tongueList()], ''); return s;
}
const tongueRow = (row) => row('My language', 'Messages, profiles and news in other languages get a Translate link. It is done on this PC.', sel({ 'aria-label': 'My language', onchange: (e) => attempt(() => tongueAsk(e.target.value), 'Saved') }, tongueList(), tongue.mine));
