'use strict';
// The on-screen keyboard, typing sounds, keyboard lights, and TV mode's screens.
const KP = { get: (k, d) => { try { return localStorage.getItem('keys.' + k) || d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('keys.' + k, v); } catch { /* only for this visit */ } } };

// ---- Typing sounds. Made on the spot, only for typing inside RigWingman ----
const SOUNDS = { off: 'Off', soft: 'Soft', click: 'Clicky', thock: 'Deep', type: 'Typewriter', pop: 'Bubble' }; let ac = null;
function keySound(kind = KP.get('sound', 'off'), big) {
  if (kind === 'off' || !SOUNDS[kind]) return; try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination); const v = .8 + Math.random() * .4;
    const noise = (len, freq, q, vol) => { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); n.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * v; f.Q.value = q; const a = ac.createGain(); a.gain.value = vol; n.connect(f).connect(a).connect(g); n.start(t); };
    const tone = (from, to, len, vol, type = 'sine') => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(from * v, t); o.frequency.exponentialRampToValueAtTime(to * v, t + len); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a).connect(g); o.start(t); o.stop(t + len); };
    if (kind === 'soft') noise(.04, 900, .8, big ? .22 : .16); if (kind === 'click') { noise(.018, 4200, 1.4, .3); noise(.03, 1800, 1, big ? .28 : .16); } if (kind === 'thock') { tone(big ? 130 : 175, 80, .07, .24); noise(.035, 520, .9, .28); } if (kind === 'type') { noise(.022, 2900, 2, .42); tone(420, 190, .035, .1, 'square'); if (big) tone(2100, 2090, .4, .05); } if (kind === 'pop') tone(big ? 300 : 420, big ? 620 : 900, .07, .16);
  } catch { /* no sound device */ }
}
const textBox = (e) => !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && ['text', 'search', 'email', 'number', 'password'].includes(e.type)));
window.addEventListener('keydown', (e) => { if (!e.repeat && textBox(e.target)) keySound(undefined, e.key === 'Enter' || e.key === ' '); }, true);

// ---- On-screen keyboard ----
const OSKROWS = { abc: ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'], sym: ['1234567890', '@#$%&*-+()', '!"\':;/?=_', ',.<>[]~'], num: ['123', '456', '789', '0'] };
function screenKeys(target, live) {
  if (document.querySelector('dialog.osk')) return; const num = target && (target.type === 'number' || target.inputMode === 'numeric'); let page = num ? 'num' : 'abc', up = false; const cap = (target && target.maxLength > 0 && target.maxLength) || 1000, hide = target && target.type === 'password';
  let text = target ? target.value : ''; const showT = h('div', { cls: 'osktext', 'aria-live': 'polite' }), keys = h('div', { cls: 'oskkeys' }), look2 = KP.get('look', 'clean'), d = h('dialog', { cls: `osk kb-${look2}`, 'aria-label': 'On-screen keyboard' });
  const paintT = () => { showT.textContent = (hide ? '\u2022'.repeat(text.length) : text) + '|'; }, put = (c) => { if (text.length < cap) text += up ? c.toUpperCase() : c; keySound(undefined, c === ' '); if (up) { up = false; draw(true); } paintT(); };
  const key = (label, fn, cls, name) => h('button', { type: 'button', cls: 'key ' + (cls || ''), 'aria-label': name || label, onclick: fn }, label);
  const done = () => { if (target) { target.value = text; target.dispatchEvent(new Event('input', { bubbles: true })); target.dispatchEvent(new Event('change', { bubbles: true })); } keySound(undefined, true); d.close(); };
  function draw(keep) {
    const was = keep && document.activeElement ? document.activeElement.getAttribute('aria-label') : null;
    keys.className = 'oskkeys' + (page === 'num' ? ' num' : ''); keys.replaceChildren(...OSKROWS[page].map((r) => h('div', null, [...r].map((c) => key(up ? c.toUpperCase() : c, () => put(c))))), h('div', null, page !== 'num' && key(up ? 'Shift on' : 'Shift', () => { up = !up; draw(true); }, 'wide', 'Shift'), page !== 'num' && key(page === 'abc' ? 'Symbols' : 'Letters', () => { page = page === 'abc' ? 'sym' : 'abc'; draw(true); }, 'wide', 'Switch letters and symbols'), page !== 'num' && key('Space', () => put(' '), 'space'), key('Delete', () => { text = text.slice(0, -1); keySound(); paintT(); }, 'wide'), key('Done', done, 'wide go')));
    if (was) { const b = [...keys.querySelectorAll('button')].find((x) => x.getAttribute('aria-label').toLowerCase() === was.toLowerCase()); if (b) b.focus(); }
  }
  d.append(h('div', { cls: 'osktop' }, showT, h('button', { type: 'button', cls: 'key', onclick: () => d.close() }, 'Cancel')), keys); d.addEventListener('close', () => { d.remove(); if (target && target.isConnected) target.focus(); });
  // A real keyboard still works while this one is open.
  d.addEventListener('keydown', (e) => { if (e.key === 'Backspace') { text = text.slice(0, -1); paintT(); e.preventDefault(); } else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.classList.contains('key'))) { e.preventDefault(); done(); } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (text.length < cap) text += e.key; paintT(); e.preventDefault(); } });
  document.body.append(d); draw(); paintT(); d.showModal(); (keys.querySelectorAll('button')[page === 'num' ? 0 : 10] || d).focus(); if (live) d.classList.add('try');
}

// ---- Lights ----
const LIGHTS = { solid: 'One color', breathe: 'Slow fade', cycle: 'Through every color', heat: 'By processor heat' }; let lampDevs = [], lampT = null, lampSaid = '';
async function lampOpen(d) { const c = Lamps.find(d.collections, Lamps.U.auto), r = Lamps.find(d.collections, Lamps.U.range === 0 ? 0 : Lamps.U.from), a = Lamps.find(d.collections, Lamps.U.count); if (!r) return null; if (!d.opened) await d.open(); if (c) await d.sendFeatureReport(c.id, Lamps.pack(c, { [Lamps.U.auto]: 0 })); let n = 1; if (a) { try { const v = await d.receiveFeatureReport(a.id), b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); n = Math.max(1, Lamps.read(a, b.length > a.bytes ? b.subarray(1) : b, Lamps.U.count) || 1); } catch { n = 65535; } } return { d, c, r, n }; }
function lampPaint() { const [r, g, b] = Lamps.colour(KP.get('light', 'solid'), KP.get('color', '#4fe0ff'), performance.now(), S.live && S.live.cpuTemp), U = Lamps.U; for (const l of lampDevs) { if (l.busy) continue; l.busy = true; l.d.sendFeatureReport(l.r.id, Lamps.pack(l.r, { [U.flags]: 1, [U.from]: 0, [U.to]: l.n - 1, [U.r]: r, [U.g]: g, [U.b]: b, [U.i]: l.r.fields.some((f) => f.use === U.i && f.size > 1) ? 255 : 1 })).catch(() => { lampDevs = lampDevs.filter((x) => x !== l); }).finally(() => { l.busy = false; }); } }
function lampRun() { clearInterval(lampT); if (!lampDevs.length) return; lampPaint(); if (KP.get('light', 'solid') !== 'solid') lampT = setInterval(lampPaint, 120); }
async function lampFind(ask) {
  lampSaid = ''; try { const devs = ask ? await navigator.hid.requestDevice({ filters: [{ usagePage: 0x59 }] }) : await navigator.hid.getDevices(); for (const d of devs) if (!lampDevs.some((l) => l.d === d)) { const l = await lampOpen(d).catch(() => null); if (l) lampDevs.push(l); } if (ask && !lampDevs.length) lampSaid = 'No keyboard or mouse with open lighting was found. Many brands only listen to their own app.'; } catch (e) { lampSaid = ask ? 'Windows did not let RigWingman reach the lights. Close the maker\u2019s own app and try again.' : ''; }
  if (lampDevs.length) KP.set('lit', '1'); lampRun(); if (S.page === 'kit') render();
}
async function lampOff() { KP.set('lit', '0'); clearInterval(lampT); for (const l of lampDevs) { try { if (l.c) await l.d.sendFeatureReport(l.c.id, Lamps.pack(l.c, { [Lamps.U.auto]: 1 })); await l.d.close(); } catch { /* unplugged */ } } lampDevs = []; render(); }
window.addEventListener('pagehide', () => { for (const l of lampDevs) if (l.c) l.d.sendFeatureReport(l.c.id, Lamps.pack(l.c, { [Lamps.U.auto]: 1 })).catch(() => {}); });

// The block on the "Mouse, keys and sound" page.
function keysBlock() {
  if (!jr) needJr().then(() => { if (S.page === 'kit') render(); }).catch(() => {}); const now = KP.get('look', 'clean'), sound = KP.get('sound', 'off'), light = KP.get('light', 'solid'), looks2 = jr ? jr.looks : [{ id: 'clean', name: 'Clean', open: true }], row = (t, d, c) => h('div', { cls: 'setrow' }, h('div', null, h('b', null, t), h('div', { cls: 'small soft' }, d)), c);
  return h('section', { cls: 'settings' }, h('h2', null, 'Make it yours'), h('h3', null, 'On-screen keyboard'), h('p', { cls: 'soft', style: 'margin:4px 0 12px' }, 'Opens by itself when you type with a controller, for example in TV mode. Pick how it looks.'),
    h('div', { cls: 'looks' }, looks2.map((x) => h('button', { type: 'button', cls: 'look kb-' + x.id, disabled: !x.open, title: x.open ? x.name : why(x), 'aria-pressed': String(now === x.id), onclick: () => { KP.set('look', x.id); render(); } }, h('span', { cls: 'key' }, 'A'), h('span', { cls: 'key' }, 'B'), h('b', null, x.name)))), h('div', { cls: 'row', style: 'margin:14px 0 8px' }, h('button', { cls: 'btn quiet', onclick: () => screenKeys(null, true) }, 'Try it')),
    row('Typing sounds', 'Plays only while you type inside RigWingman. It never listens anywhere else', h('div', { cls: 'row' }, sel({ 'aria-label': 'Typing sounds', onchange: (e) => { KP.set('sound', e.target.value); keySound(e.target.value, true); } }, Object.entries(SOUNDS), sound), h('button', { cls: 'btn quiet', onclick: () => [0, 130, 250, 420].forEach((t, i) => setTimeout(() => keySound(undefined, i === 3), t)) }, 'Listen'))),
    row('Lights on my keyboard and mouse', lampDevs.length ? `Connected to ${lampDevs.map((l) => l.d.productName || 'your device').join(' and ')}` : lampSaid || 'Works with devices that support Windows Dynamic Lighting. Turn Dynamic Lighting off in Windows first, so the two do not fight', h('div', { cls: 'row' }, lampDevs.length ? h('button', { cls: 'btn quiet', onclick: lampOff }, 'Give the lights back') : h('button', { cls: 'btn', onclick: () => lampFind(true) }, 'Find my lights'), h('button', { cls: 'btn quiet', onclick: () => attempt(() => call('screen', 'lighting')) }, 'Windows lighting'))),
    lampDevs.length > 0 && row('What they show', 'Changes are always slow and never flash', h('div', { cls: 'row' }, sel({ 'aria-label': 'What the lights show', onchange: (e) => { KP.set('light', e.target.value); lampRun(); render(); } }, Object.entries(LIGHTS), light), ['solid', 'breathe'].includes(light) && h('input', { type: 'color', value: KP.get('color', '#4fe0ff'), 'aria-label': 'Color', oninput: (e) => { KP.set('color', e.target.value); lampRun(); } }))));
}

// ---- TV mode ----
let tvNow = null; const TVRES = [['keep', 'Leave it as it is'], ['best', 'Best the TV can show'], ['uhd', '4K'], ['qhd', '1440p'], ['hd', '1080p, smoothest']];
function tvApply(s) { tvNow = s; bigOn = !!s.on; document.body.classList.toggle('tv', bigOn); if (S.page) { nav(); if (S.page === 'settings') render(); } }
window.rig.on('tv', (s) => { if (s.found) { if (!document.querySelector('dialog[open]')) tvAsk(s); return; } tvApply(s); if (s.back) toast('Welcome back. Your screen is how it was'); });
function tvAsk(s) {
  const always = h('input', { type: 'checkbox', id: 'tvalways' }), d = dialogOf(`${s.name} is connected`, h('p', { cls: 'soft', style: 'margin:8px 0 14px' }, 'TV mode fills the TV with your games, in big letters you can read from the couch. Use a controller or a keyboard.'), h('label', { cls: 'small', style: 'display:flex;gap:9px;align-items:center;margin-bottom:16px' }, always, 'Do this every time I plug it in'),
    h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: async () => { d.close(); if (always.checked) await call('tv-set', { ask: 'always' }); const r = await attempt(() => call('tv-on', s.id, s.name)); if (r) { tvApply(r); show('library'); } } }, 'Start TV mode'), h('button', { cls: 'btn quiet', onclick: () => d.close() }, 'Not now'), h('button', { cls: 'btn quiet', onclick: () => { d.close(); call('tv-set', { ask: 'never' }); toast('You can turn this back on in Settings'); } }, 'Do not ask again')));
}
function tvRows(row, flip2) {
  if (!tvNow) { call('tv-get').then((r) => { tvApply(r); }).catch(() => {}); return null; } const t = tvNow, put = async (c) => { const r = await attempt(() => call('tv-set', c)); if (r) { tvNow = r; render(); } };
  return [row('TV mode', 'Fills the screen with larger text, for the couch. F11 or the Menu button on a controller also works.', h('button', { cls: 'btn quiet', onclick: () => bigScreen() }, bigOn ? 'Leave TV mode' : 'Start TV mode')), row('When I plug in a TV', null, h('div', { cls: 'seg', role: 'group', 'aria-label': 'When I plug in a TV' }, [['ask', 'Ask me'], ['always', 'Start TV mode'], ['never', 'Do nothing']].map(([v, n]) => h('button', { 'aria-pressed': String(t.ask === v), onclick: () => put({ ask: v }) }, n)))),
    row('Screen size for games in TV mode', 'Set just before a game starts, and put back when it closes.', sel({ 'aria-label': 'Screen size for games in TV mode', onchange: (e) => put({ res: e.target.value }) }, TVRES, t.res)), row('Turn off my other screens while I play', 'The picture goes only to the TV during a game started in TV mode, then your other screens come back.', h('button', { cls: 'switch', role: 'switch', 'aria-checked': String(!!t.only), 'aria-label': 'Turn off my other screens while I play', onclick: () => put({ only: !t.only }) }, t.only ? 'On' : 'Off'))];
}
