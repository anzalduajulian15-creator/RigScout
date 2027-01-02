'use strict';
const $ = (q) => document.querySelector(q), main = $('#main');
// Build elements from data as text only, so names from Windows or the web can never run as code.
function h(tag, props, ...kids) {
  const svg = /^(svg|g|rect|circle|ellipse|path|text|line|polyline|polygon|defs|linearGradient|radialGradient|stop|pattern|clipPath|filter|feGaussianBlur)$/.test(tag), e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') { e.value = v; if ('defaultValue' in e) e.defaultValue = v; } else e.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
const S = { page: null, res: null, budget: 700, rig: null, live: null, err: null, a: null, hist: [], part: null, session: null, result: null, games: null, filter: 'all', q: '', open: null, prices: {}, demo: false, set: { unit: 'C', theme: 'arcade' }, watch: [], overlay: false, version: '', update: null };
// The same rule for every other way of putting something on the page: an unmet condition is never written out as the word "false".
for (const f of ['replaceChildren', 'append', 'prepend']) { const was = Element.prototype[f]; Element.prototype[f] = function (...k) { return was.apply(this, k.flat(9).filter((x) => x != null && typeof x !== 'boolean')); }; }
const call = (...a) => window.rig.call(...a);
const go = (u) => call('open', u).catch((e) => toast(e.message));
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200); }
const PAGES = [['overview', 'Overview'], ['library', 'Library'], ['clips', 'Clips'], ['friends', 'Friends'], ['charts', 'Top games'], ['mods', 'Mods'], ['cloud', 'Cloud gaming'], ['homes', 'Steam, Xbox, PS'], ['saves', 'Game saves'], ['changes', 'What changed'], ['news', 'News'], ['town', 'Home'], ['videos', 'Videos'], ['chat', 'Chat'], ['dms', 'Messages'], ['journey', 'Achievements'], ['quests', 'Trophies'], ['prizes', 'Prizes'], ['disc', 'Discord'], ['help', 'Help'], ['top', 'Leaderboard'], ['me', 'Profile'], ['fix', 'Fix it'], ['ask', 'Ask Wingman'], ['temps', 'Temps'], ['pads', 'Controllers'], ['kit', 'Mouse, keys and sound'], ['devices', 'Devices'], ['net', 'Internet'], ['vpn', 'VPN'], ['games', 'Can I run it'], ['power', 'Performance'], ['fans', 'Fans'], ['guard', 'Security'], ['upgrades', 'Upgrades'], ['build', 'PC builder'], ['planner', 'Planner'], ['deals', 'Deals'], ['tune', 'Tune-up'], ['speed', 'Speed test'], ['parts', 'My parts'], ['updates', 'Updates'], ['fit', 'Every part that fits'], ['code', 'Learn to code'], ['linux', 'Try Linux'], ['tor', 'Privacy and Tor'], ['settings', 'Settings']];
const level = (kind, v) => { const l = { cpu: [80, 92], gpu: [80, 88], disk: [65, 78] }[kind]; return v == null ? null : v >= l[1] ? 'bad' : v >= l[0] ? 'warn' : 'good'; };
// A laptop, and a PC whose graphics are part of the processor, need other advice than a tower.
const isLap = () => !!(S.rig && S.rig.system.laptop), seemsLap = () => (S.set.shape === 'auto' || !S.set.shape ? isLap() : S.set.shape === 'laptop'), inChip = () => !!(S.rig && S.rig.gpu && S.rig.gpu.match && S.rig.gpu.match.integrated), tidy2 = (t) => String(t || '').replace(/\((R|TM|C)\)|[®™]/gi, '').replace(/\s*@\s*[\d.]+\s*GHz.*$/i, '').replace(/\s+/g, ' ').trim(), pcName = (y) => { const m = tidy2(y.maker), n = tidy2(y.model); return !m || n.toLowerCase().startsWith(m.toLowerCase()) ? n : `${m} ${n}`; };
const WORD = { good: 'Good', warn: 'Warm', bad: 'Too hot' };
const deg = (v) => (v == null ? 'No reading' : S.set.unit === 'F' ? Math.round(v * 1.8 + 32) + '°F' : Math.round(v) + '°C'), inUnit = (t) => t.replace(/(\d+)°C/g, (_, n) => deg(+n)), pct = (v) => (v == null ? 'No reading' : Math.round(v) + '%');
const used = (v) => (v == null ? 'No reading' : pct(v) + ' used'), money = (n) => '$' + Number(n).toLocaleString('en-US');
const short = (n) => String(n || 'Unknown').replace(/\((R|TM|C)\)|[®™]/gi, '').replace(/^NVIDIA |^AMD |^Intel |\d+th Gen Intel |\s+\d+-Core Processor|\s*@\s*[\d.]+\s*GHz.*$|\s+CPU.*$| w\/.*$| with Radeon.*$/g, '').replace(/\s+/g, ' ').trim();

// One small drawing per page, 20 units square.
const ICON = {
  overview: 'M3 3h14v14H3z M7 7h6v6H7z M10 3v4 M10 13v4 M3 10h4 M13 10h4', fix: 'M12.5 3a4.5 4.5 0 0 0-4 6.3L3 14.8 5.2 17l5.5-5.5a4.5 4.5 0 0 0 6-5.7l-2.7 2.7-2.4-2.4 2.7-2.7A4.5 4.5 0 0 0 12.5 3z',
  pads: 'M6 5.500h8a4 4 0 0 1 3.900 3.100l1 4.200a2 2 0 0 1-3.500 1.700L13.500 12h-7l-1.900 2.500a2 2 0 0 1-3.500-1.700l1-4.200A4 4 0 0 1 6 5.500zM6.500 7.500v3M5 9h3M13.500 8.200v.1M14.800 9.700v.1',
  power: 'M11 2.5 4.5 11.5H10l-1 6 6.5-9H10z', guard: 'M10 2.5l6 2.3v4.7c0 4-2.6 6.6-6 8-3.4-1.4-6-4-6-8V4.8z',
  chat: 'M3 4h14v9H9l-4 4v-4H3z M7 8.5h6',
  friends: 'M7 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M2.5 16c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4 M13.5 9a2 2 0 1 0 0-4 M14 12c2 .2 3.5 1.6 3.5 3.7',
  library: 'M3 4h3v12H3z M8.5 4h3v12h-3z M14 4.6l2.9-.7 2 11.4-2.9.7z', vpn: 'M10 2.5l6 2.3v4.7c0 4-2.6 6.6-6 8-3.4-1.4-6-4-6-8V4.8z M7.5 10l1.8 1.8 3.4-3.6',
  temps: 'M8 11.5V4a2 2 0 0 1 4 0v7.5a3.5 3.5 0 1 1-4 0z M10 8v6', net: 'M2.5 8a11 11 0 0 1 15 0 M5 11a7.5 7.5 0 0 1 10 0 M7.6 14a3.8 3.8 0 0 1 4.8 0 M10 16.8h.1', games: 'M6 6h8a4 4 0 0 1 4 4.5l-.6 3a2 2 0 0 1-3.5.8L12.5 13h-5l-1.4 1.3a2 2 0 0 1-3.5-.8L2 10.5A4 4 0 0 1 6 6z M6.5 8.5v3 M5 10h3 M13.5 10h.1',
  upgrades: 'M10 17V5 M5 9.5 10 4l5 5.5 M4 17h12', planner: 'M3 5h14 M3 10h14 M3 15h14 M7 3v4 M13 8v4 M9 13v4', deals: 'M3 3h7l7 7-7 7-7-7z M7 7h.1', tune: 'M10 3v3 M10 14v3 M3 10h3 M14 10h3 M5 5l2 2 M13 13l2 2 M15 5l-2 2 M7 13l-2 2',
  code: 'M7 5 2.500 10 7 15 M13 5l4.500 5-4.500 5 M11.500 3.500l-3 13',
  speed: 'M3 14a7.5 7.5 0 1 1 14 0 M10 13l4-5', parts: 'M4 4h12v4H4z M4 12h12v4H4z M7 6h.1 M7 14h.1', settings: 'M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M10 2v3 M10 15v3 M2 10h3 M15 10h3',
};
const icon = (id) => h('svg', { viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, h('path', { d: ICON[id] }));
const mark = () => h('svg', { viewBox: '80 100 860 860', 'aria-hidden': 'true' }, [[450, 455, 1, '#4fe0ff', '#1fa9d6'], [790, 650, 0.58, '#ffe14d', '#f0a92e']].map(([x, y, k, a, b]) => h('g', { transform: `translate(${x} ${y}) rotate(32) scale(${k})` }, h('path', { d: 'M0-330-250 250 0 130Z', fill: a }), h('path', { d: 'M0-330 250 250 0 130Z', fill: b }))));
// The menu shows a few places. Pages that belong together sit under one of them as tabs.
const HUBS = [['play', 'Play', 'games', ['library', 'homes', 'cloud', 'charts', 'mods', 'saves', 'clips', 'friends', 'news', 'games']], ['wing', 'Wingman', 'ask', ['ask']], ['talk', 'Community', 'chat', ['town', 'chat', 'videos', 'dms', 'journey', 'quests', 'prizes', 'top', 'disc', 'help', 'me']], ['pc', 'My PC', 'overview', ['overview', 'temps', 'fix', 'updates', 'parts', 'speed']], ['gear', 'Gear', 'pads', ['pads', 'kit', 'devices']], ['perf', 'Performance', 'power', ['power', 'fans', 'tune', 'changes']], ['safe', 'Security', 'guard', ['guard']], ['online', 'Internet', 'net', ['net', 'vpn', 'tor']], ['shop', 'Upgrades', 'upgrades', ['upgrades', 'build', 'fit', 'planner', 'deals']], ['learn', 'Learn', 'code', ['code', 'linux']], ['set', 'Settings', 'settings', ['settings']]];
const hubOf = (page) => HUBS.find((x) => x[3].includes(page)), lastIn = {}, inHub = (x) => x[3].filter((p) => !isOff(p));
// A page that is switched off still gets its place while it is open, so nobody is lost.
const hubTitle = (x) => (x[0] === 'talk' && offList().includes('people') && !offList().includes('awards') ? 'Trophies' : x[1]);
function nav() { if (!S.page) return;
  const now = hubOf(S.page); lastIn[now[0]] = S.page;
  $('#nav').replaceChildren(h('div', { cls: 'brand' }, mark(), 'RigWingman'), S.a && h('button', { cls: 'findbtn', onclick: openFind }, h('svg', { viewBox: '0 0 20 20', width: 17, height: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'aria-hidden': 'true' }, h('circle', { cx: 8.5, cy: 8.5, r: 5.5 }), h('path', { d: 'M13 13l4.500 4.500' })), 'Search', h('kbd', null, 'Ctrl K')), ...HUBS.filter((x) => x === now || inHub(x).length).filter((x) => !bigOn || x === now || ['play', 'wing', 'talk', 'pc', 'gear', 'set'].includes(x[0])).map((x) => h('button', { 'data-page': x === now ? S.page : inHub(x)[0], 'aria-current': x === now ? 'page' : null, onclick: () => show(x === now || !lastIn[x[0]] || isOff(lastIn[x[0]]) ? inHub(x)[0] || x[3][0] : lastIn[x[0]]) }, x[0] === 'wing' && mateOn() ? h('span', { cls: 'navface', 'aria-hidden': 'true' }, Mates.draw(h, mateId(), 'calm')) : icon(x[2]), hubTitle(x), x[0] === 'talk' && !offList().includes('people') && unreadCount() > 0 && h('b', { cls: 'count' }, unreadCount()))), ...(bigOn ? [h('button', { cls: 'btn quiet leave', onclick: () => bigScreen(false) }, 'Leave TV mode')] : []),
    h('div', { cls: 'foot small soft' }, S.notes && S.notes.fresh && h('button', { cls: 'link small nowplay', onclick: () => show('news') }, `New: ${S.notes.list[0].title}`), friendCount() > 0 && !offList().includes('people') && h('button', { cls: 'link small nowplay', onclick: () => show('friends') }, `${friendCount()} friend${friendCount() > 1 ? 's' : ''} online`), h('button', { cls: 'link small nowplay', onclick: () => looksBox() }, 'Change background'), S.playing && h('span', { cls: 'nowplay' }, `Playing ${S.playing.name}`), gdRun && h('span', { cls: 'nowplay' }, 'Scanning for viruses'), S.a && [h('span', { cls: 'modelab' }, 'Performance mode'), modeBar()], h('div', { cls: 'footline' }, S.update ? h('button', { cls: 'link small', onclick: () => show('updates') }, `Version ${S.update.version} is ready`) : S.demo ? 'Showing a sample PC' : ''), S.support && h('button', { cls: 'link small', onclick: () => go(S.support) }, 'Support RigWingman'), S.a && h('button', { cls: 'link small', onclick: () => (cs && cs.state === 'in' ? ticketBox('complaint') : feedback()) }, 'Tell us what broke')));
}
const tabs = () => { const x = hubOf(S.page), l = x[3].filter((p) => p === S.page || !isOff(p)); return l.length > 1 && h('div', { cls: 'tabs', role: 'group', 'aria-label': hubTitle(x) }, l.map((id) => h('button', { 'data-page': id, 'aria-current': S.page === id ? 'page' : null, onclick: () => show(id) }, PAGES.find((p) => p[0] === id)[1]))); };
let tidyT; const HEAVY9 = ['me', 'prizes', 'quests', 'journey', 'town', 'library', 'videos', 'homes', 'clips', 'mods', 'charts', 'games'];
function show(id) { if (S.page === 'kit') stopKit(); if (S.page === 'devices' && id !== 'devices') call('gear-watch', false).catch(() => {}); if (id === 'kit' && S.page !== 'kit') kitIn = null; if (S.page === 'friends' && id !== 'friends') call('friends-watch', false).catch(() => {}); if (S.page === 'vpn' && id !== 'vpn') leaveVpn(); if (cs && cs.shield && (id === 'dms') !== (S.page === 'dms')) call('shield', id === 'dms').catch(() => {}); if (['chat', 'dms'].includes(S.page) && S.page !== id) { call('c-close').catch(() => {}); chanMsgs = null; } if (id === 'library') { libOpen = null; if (lib) loadLib(); } if (S.page === 'net' && id !== 'net') call('net-live', false).catch(() => {}); S.hello = false; if (HEAVY9.includes(S.page) && id !== S.page) { clearTimeout(tidyT); tidyT = setTimeout(() => window.rig.tidy && window.rig.tidy(), 1500); } S.page = id; nav(); render(); main.scrollTop = 0; main.focus(); }
const resPick = () => h('div', { cls: 'row' }, h('span', { cls: 'soft', id: 'reslab' }, 'I play at'), h('div', { cls: 'seg', role: 'group', 'aria-labelledby': 'reslab' }, ['1080p', '1440p', '4K'].map((r) => h('button', { 'aria-pressed': String(S.res === r), onclick: async () => { S.res = r; S.games = null; await analyze(); lib = null; render(); } }, r))));
const head = (t, p, right) => h('div', { cls: 'head' }, h('div', null, h('h1', null, t), p && h('p', { cls: 'soft' }, p)), right);
async function analyze() { S.a = await call('analyze', S.res, S.budget); S.res = S.a.res; }

// ---- Overview ----
const ABOUT = {
  cpu: ['Processor', 'The brain. It runs game logic, physics and enemies, and hands the graphics card its instructions.'],
  gpu: ['Graphics card', 'Draws every frame you see. For most games this part decides your frame rate and how good the game looks.'],
  ram: ['Memory', 'Short-term workspace for whatever is running. Too little causes stutter. It empties when you shut down.'],
  disk: ['Storage', 'Where Windows and your games live. A faster drive means shorter loading screens, not more frames.'],
  board: ['Motherboard', 'Connects everything. It decides which processors and memory will fit, so check it before you upgrade.'],
  cool: ['Cooling', 'Moves heat out of the PC. Desktops use fans or liquid, laptops a fan and a copper pipe. All of them are fine while the temperatures stay in range.'],
};
function partState(p) {
  const { rig: r, live: L } = S, v = L || {}, iss = S.a.health.issues.filter((i) => (p === 'cool' ? /-hot$/.test(i.id) : i.part === p || (p === 'gpu' && i.part === 'screen')));
  const rpm = (v.fans || []).map((f) => f.rpm);
  const worst = iss.some((i) => i.level === 'bad') ? 'bad' : iss.some((i) => i.level === 'warn') ? 'warn' : null;
  const t = p === 'cpu' ? level('cpu', v.cpuTemp) : p === 'gpu' ? level('gpu', v.gpuTemp) : null;
  const led = worst === 'bad' || t === 'bad' ? 'bad' : worst || t === 'warn' ? 'warn' : p === 'cool' && !rpm.length ? 'none' : 'good';
  const text = {
    cpu: [short(r.cpu.name), v.cpuTemp != null ? deg(v.cpuTemp) : used(v.cpuLoad)], gpu: [short(r.gpu && r.gpu.name), v.gpuTemp != null ? deg(v.gpuTemp) : used(v.gpuLoad)],
    ram: [`${r.ram.totalGB || '?'} GB ${r.ram.kind || ''}`, pct(v.ramLoad)], disk: [r.bootDisk ? short(r.bootDisk.name) : `${r.disks.length} drives`, (() => { const c = r.volumes.find((x) => x.system); return c ? `${c.freeGB} GB free` : ''; })()],
    board: [pcName(r.board) || 'Motherboard', ''], cool: [rpm.length ? `${rpm.length} fan${rpm.length > 1 ? 's' : ''}` : 'Fans', rpm.length ? `${Math.max(...rpm).toLocaleString()} rpm` : 'Runs by itself'],
  }[p];
  if (!L && !['disk', 'board', 'cool'].includes(p)) text[1] = 'Reading';
  return { led, name: text[0], val: text[1], iss };
}
const fit = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
const STATE = { good: 'Good', warn: 'Check', bad: 'Fix now', none: '' };
// Seconds per turn. Slowed down enough to follow by eye, and stopped when the real fan is stopped.
const turnFor = (rpm, load) => (rpm === 0 ? 0 : rpm ? Math.min(6, Math.max(.7, 2200 / rpm)) : 4 - 3 * Math.min(100, load || 0) / 100);
// Starting part-way through keeps a fan from jumping when the page redraws.
const spinner = (src, turn, style) => h('img', { src: `art/${src}.webp`, alt: '', draggable: 'false', cls: 'spin' + (turn ? '' : ' off'), style: `${style || ''};--turn:${(turn || 4).toFixed(2)}s;animation-delay:-${(Date.now() / 1000 % (turn || 4)).toFixed(2)}s` });
const HOT = { cpu: [62, 14, 222, 238], ram: [304, 50, 204, 212], disk: [62, 254, 240, 36], gpu: [16, 292, 488, 150], board: [296, 450, 208, 78], cool: [528, 4, 188, 532] };
function rigMap() {
  if (seemsLap()) return lapMap();
  const lim = S.a.balance.limiter, L = S.live || {}, at = (x, y, w, hh) => `left:${x / 7.2}%;top:${y / 5.4}%;width:${w / 7.2}%;height:${hh / 5.4}%`;
  const sprite = (n, cx, cy, d, turn) => spinner(n, turn, at(cx - d / 2, cy - d / 2, d, d));
  const caseRpm = Math.max(0, ...(L.fans || []).filter((f) => !/gpu/i.test(f.name)).map((f) => f.rpm)) || null, tc = turnFor(caseRpm, L.cpuLoad), tg = turnFor(L.gpuFan, L.gpuLoad);
  const n = Math.min(4, S.rig.ram.sticks.length || 2), slots = { 1: [1], 2: [1, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3] }[n];
  const A = 'M196 112 C214 94 232 48 262 40 C300 30 400 30 440 30 C480 30 500 30 520 30', B = 'M520 270 C500 270 480 285 440 285 C400 285 330 285 300 275 C262 262 232 204 206 190';
  const heat = level('cpu', L.cpuTemp), warm = heat === 'warn' ? '#ff8a1f' : heat === 'bad' ? '#ff2a2a' : null;
  const part = (p) => { const s = partState(p), state = STATE[s.led]; return h('button', { cls: `part at-${p}`, style: at(...HOT[p]) + `;--c:var(--${p})`, 'aria-pressed': String(S.part === p), 'aria-label': `${ABOUT[p][0]}: ${s.name}. ${s.val}. ${state}.${lim === p ? ' This is your current limit.' : ''}`, onclick: () => pickPart(p, true) },
    h('span', { cls: 'chip' }, h('span', { cls: 'chipline' }, h('span', { cls: 'kind' }, lim === p ? `${ABOUT[p][0]}, your limit` : ABOUT[p][0]), h('span', { cls: 'state ' + s.led }, state)), h('span', { cls: 'chipline' }, h('b', null, s.name), p !== 'cpu' && s.val && h('span', { cls: 'cv' }, s.val)))); };
  return h('div', { cls: 'map', role: 'group', 'aria-label': 'Picture of a gaming PC with your readings on it. Select a part to learn about it.' },
    h('img', { src: 'art/rig.webp', alt: '', draggable: 'false', cls: 'scene' }), slots.map((i) => h('img', { src: 'art/ram.webp', alt: '', style: at(309 + i * 34, 53, 26, 212) })),
    sprite('fan-pink', 622, 96, 156, tc), sprite('fan-violet', 622, 270, 156, tc), sprite('fan-cyan', 622, 444, 156, tc), [96, 260, 424].map((x) => sprite('gpufan', x, 367, 124, tg)),
    h('svg', { viewBox: '0 0 720 540', cls: 'loop', 'aria-hidden': 'true' }, warm && [A, B].map((d) => h('path', { d, cls: 'tint', stroke: warm })), [A, B].map((d) => h('path', { d, cls: 'flow' }))),
    h('div', { cls: 'lcd', style: at(95, 103, 114, 114), 'aria-hidden': 'true' }, h('b', null, L.cpuTemp != null ? deg(L.cpuTemp).replace(/[CF]$/, '') : L.cpuLoad != null ? pct(L.cpuLoad) : '--'), h('span', null, L.cpuTemp != null ? 'Processor' : 'Load')),
    ['cpu', 'ram', 'disk', 'gpu', 'board', 'cool'].map(part));
}
function lapArt(sticks, slots) {
  const stick = (y, on) => h('g', null, h('rect', { x: 462, y, width: 236, height: 58, rx: 5, fill: on ? '#1c6b54' : 'none', stroke: on ? '#2f9c7c' : '#4a4480', 'stroke-width': 2, 'stroke-dasharray': on ? null : '7 6' }), on && [0, 1, 2, 3].map((i) => h('rect', { x: 476 + i * 54, y: y + 11, width: 42, height: 28, rx: 3, fill: '#0c1f1b' })), on && h('path', { d: `M470 ${y + 52}H690`, stroke: '#ffd27a', 'stroke-width': 7, 'stroke-dasharray': '5 3' }));
  return h('svg', { viewBox: '0 0 720 540', 'aria-hidden': 'true', cls: 'scene' },
    h('defs', null, h('linearGradient', { id: 'lpa', x1: 0, y1: 0, x2: 1, y2: 1 }, h('stop', { offset: 0, 'stop-color': '#3a3568' }), h('stop', { offset: 1, 'stop-color': '#1a1638' })), h('linearGradient', { id: 'lpc', x1: 0, y1: 0, x2: 0, y2: 1 }, h('stop', { offset: 0, 'stop-color': '#ffc48a' }), h('stop', { offset: .5, 'stop-color': '#c9733a' }), h('stop', { offset: 1, 'stop-color': '#7d3d1c' })), h('linearGradient', { id: 'lpb', x1: 0, y1: 0, x2: 0, y2: 1 }, h('stop', { offset: 0, 'stop-color': '#2b2752' }), h('stop', { offset: 1, 'stop-color': '#151230' }))),
    h('rect', { x: 2, y: 2, width: 716, height: 536, rx: 26, fill: 'url(#lpa)' }), h('rect', { x: 14, y: 14, width: 692, height: 512, rx: 18, fill: '#120e2b' }), h('path', { d: 'M24 24H440V210H696V330H24Z', fill: '#16323a' }), h('path', { d: 'M40 316H430M40 300H300M452 236V320M468 316H680M300 40V60M320 40V60M340 40V60M360 40V60M240 250H290M430 130H456', stroke: '#2f6f78', 'stroke-width': 3, fill: 'none' }),
    h('circle', { cx: 122, cy: 138, r: 92, fill: '#0c0a20', stroke: '#4a4480', 'stroke-width': 5 }), h('path', { d: 'M186 84C230 66 250 92 286 96H396M190 196C236 214 250 176 286 172H396', stroke: 'url(#lpc)', 'stroke-width': 20, fill: 'none', 'stroke-linecap': 'round' }), h('path', { d: 'M186 80C230 62 250 88 286 92H396M190 192C236 210 250 172 286 168H396', stroke: '#ffe3c4', 'stroke-opacity': .5, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }),
    h('rect', { x: 262, y: 60, width: 148, height: 148, rx: 12, fill: '#4b3a34', stroke: '#c9733a', 'stroke-width': 4 }), h('rect', { x: 278, y: 76, width: 116, height: 116, rx: 10, fill: '#0a0818', stroke: 'var(--cpu)', 'stroke-width': 4 }),
    stick(36, true), slots > 1 && stick(108, sticks > 1), h('rect', { x: 462, y: 222, width: 236, height: 50, rx: 5, fill: '#20356b', stroke: '#4f6fc4', 'stroke-width': 2 }), h('rect', { x: 476, y: 232, width: 64, height: 30, rx: 3, fill: '#0b1230' }), h('rect', { x: 550, y: 232, width: 64, height: 30, rx: 3, fill: '#0b1230' }), h('circle', { cx: 686, cy: 247, r: 6, fill: '#c6cbe8' }),
    h('rect', { x: 28, y: 372, width: 664, height: 142, rx: 12, fill: 'url(#lpb)', stroke: '#4a4480', 'stroke-width': 2 }), [0, 1, 2, 3].map((i) => h('rect', { x: 42 + i * 160, y: 386, width: 148, height: 114, rx: 8, fill: '#0f0c26', stroke: '#332d63', 'stroke-width': 2 })), h('path', { d: 'M360 412L338 448H358L352 476L382 438H362L368 412Z', fill: 'var(--good)' }), [[34, 34], [686, 34], [34, 350], [686, 350], [360, 356]].map(([x, y]) => h('circle', { cx: x, cy: y, r: 6, fill: '#8f8ac0' })));
}
// A laptop seen from below with its cover off: a fan, a copper pipe, short memory sticks and the battery.
function lapMap() {
  const lim = S.a.balance.limiter, L = S.live || {}, rpm = Math.max(0, ...(L.fans || []).map((f) => f.rpm)) || null, turn = turnFor(rpm, L.cpuLoad), two = !inChip(), sticks = Math.max(1, Math.min(2, S.rig.ram.sticks.length || 1)), slots = Math.max(sticks, Math.min(2, S.rig.ram.slots || 2));
  const at = { cool: [3.5, 7, 27, 42], cpu: [33, 9, 27, 40], ram: [64, 6, 33, 30], disk: [64, 40, 33, 15], gpu: [33, 52, 27, 12], board: [3.5, 52, 27, 12] };
  const part = (p) => { const s = partState(p), st = STATE[s.led], box = at[p]; return h('button', { cls: `part lpp lp-${p}`, style: `left:${box[0]}%;top:${box[1]}%;width:${box[2]}%;height:${box[3]}%;--c:var(--${p})`, 'aria-pressed': String(S.part === p), 'aria-label': `${ABOUT[p][0]}: ${s.name}. ${s.val}. ${st}${lim === p ? ' This sets your speed in games.' : ''}`, onclick: () => pickPart(p, true) }, h('span', { cls: 'lpchip' }, h('span', null, p === 'gpu' && inChip() ? 'Built-in graphics' : ABOUT[p][0], st && h('i', { cls: 'state ' + s.led }, st)), h('b', null, s.name), s.val && p !== 'cpu' && h('em', null, s.val))); };
  return h('div', { cls: 'map lap', role: 'group', 'aria-label': 'Picture of the inside of a laptop with your readings on it. Select a part to learn about it.' }, lapArt(sticks, slots),
    spinner('gpufan', turn, 'left:5%;top:9.6%;width:23.9%;height:31.9%'), two && h('span', { cls: 'sr' }, 'This laptop has a graphics chip of its own.'), h('div', { cls: 'lcd lplcd', 'aria-hidden': 'true' }, h('b', null, L.cpuTemp != null ? deg(L.cpuTemp).replace(/[CF]$/, '') : L.cpuLoad != null ? pct(L.cpuLoad) : '--'), h('span', null, L.cpuTemp != null ? 'Processor' : 'Load')), ['cool', 'cpu', 'ram', 'disk', 'gpu', 'board'].map(part), h('span', { cls: 'lpbat' }, batWords()));
}
// How full the battery is. The window knows that by itself, without asking Windows for anything.
let bat9 = null; const batWords = () => (bat9 ? `Battery ${Math.round(bat9.level * 100)}%${bat9.charging ? ', charging' : ''}` : 'Battery');
if (navigator.getBattery) navigator.getBattery().then((b) => { bat9 = b; const put = () => { const e = document.querySelector('.lpbat'); if (e) e.textContent = batWords(); }; put(); for (const k of ['levelchange', 'chargingchange']) b.addEventListener(k, put); }).catch(() => {});
// Says what kind of PC was found, lets people correct it, and lets them pick how it looks. Advice always follows the real PC.
function shapeCard(first) {
  const box = h('div', { cls: 'shape10' }), kind = () => (isLap() ? 'laptop' : 'desktop'), put9 = async (c) => { const r = await attempt(() => call('settings', c)); if (!r) return; S.set = r; };
  const fix = async () => { await put9({ really: isLap() ? 'desktop' : 'laptop', shape: 'auto' }); if (S.set.really === (S.rig.system.found ? 'laptop' : 'desktop')) await put9({ really: 'auto' }); const r = await attempt(() => call('scan')); if (r) { S.rig = r.rig; await analyze(); } draw(); after(); };
  const after = () => { if (!S.hello && S.page === 'overview') { const m = document.querySelector('.map'); if (m) m.replaceWith(S.set.picture === 'blocks' ? blockMap() : rigMap()); } };
  const draw = () => box.replaceChildren(h('div', { cls: 'grow' }, h('h2', null, S.rig.system.hand && isLap() ? `This is a handheld PC: ${S.rig.system.hand}` : `This is a ${kind()}`), h('p', { cls: 'soft' }, `${[pcName(S.rig.system)].filter((x) => x && !/to be filled|system product|default string|^custom/i.test(x)).map((x) => x + '. ').join('')}${S.rig.system.found === isLap() ? 'RigWingman worked that out from Windows.' : 'You told RigWingman so.'} Your advice is made for it.`), h('button', { cls: 'link small', onclick: fix }, `No, it is a ${isLap() ? 'desktop' : 'laptop'}`)),
    h('div', { cls: 'shapes', role: 'group', 'aria-label': 'How your PC looks here' }, [['laptop', 'Laptop'], ['desktop', 'Desktop']].map(([id, n]) => h('button', { 'aria-pressed': String(seemsLap() === (id === 'laptop')), onclick: async () => { await put9({ shape: id === kind() ? 'auto' : id }); draw(); after(); } }, h('span', { cls: 'shapepic' }, id === 'laptop' ? lapArt(2, 2) : h('img', { src: 'art/rig.webp', alt: '' })), h('b', null, `Show a ${n.toLowerCase()}`)))), first ? '' : h('button', { cls: 'btn', onclick: async () => { await put9({ shapeSeen: true }); box.remove(); toast('You can change this in Settings'); } }, 'Looks good'));
  draw(); return box;
}
// The flat layout, for people who like it better or want less on screen.
function blockMap() {
  const lim = S.a.balance.limiter, L = S.live || {};
  // The fans turn at a speed that follows the real graphics card load, and keep their place when the page redraws.
  const turn = 5 - 4 * Math.min(100, L.gpuLoad || 0) / 100, spin = `--turn:${turn.toFixed(1)}s;animation-delay:-${(Date.now() / 1000 % turn).toFixed(2)}s`;
  const part = (p, x, y, w, hh, n, extra) => {
    const s = partState(p), slim = hh < 90, state = STATE[s.led], pw = state.length * 7.6 + 20;
    return h('g', { cls: 'part', role: 'button', tabindex: 0, 'aria-pressed': String(S.part === p), 'aria-label': `${ABOUT[p][0]}: ${s.name}. ${s.val}. ${state}.${lim === p ? ' This is your current limit.' : ''}`, onclick: () => pickPart(p), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickPart(p, true); } } },
      h('rect', { x, y, width: w, height: hh, rx: 8, fill: `var(--${p})` }), extra,
      h('rect', { x: x + w - pw - 12, y: y + 12, width: pw, height: 24, rx: 5, cls: 'pill' }), h('text', { x: x + w - 12 - pw / 2, y: y + 29, 'text-anchor': 'middle', cls: 'pilltext', style: `fill:var(--${s.led})` }, state),
      h('text', { x: x + 18, y: y + 29, cls: 'kind' }, ABOUT[p][0]), h('text', { x: x + 18, y: y + 53, cls: 'name' }, fit(s.name, n)),
      s.val && !slim && h('text', { x: x + 18, y: y + 91, cls: 'val' }, s.val), s.val && slim && h('text', { x: x + w - 14, y: y + 53, 'text-anchor': 'end', cls: 'kind' }, s.val),
      lim === p && h('text', { x: x + 18, y: y + hh - 13, cls: 'kind', style: 'font-weight:600' }, 'Your current limit'));
  };
  const fan = (cx) => h('g', { 'aria-hidden': 'true' }, h('circle', { cx, cy: 382, r: 47, cls: 'detail' }), h('g', { cls: 'fan', style: spin }, h('circle', { cx, cy: 382, r: 42, fill: 'transparent' }), [0, 60, 120, 180, 240, 300].map((a) => h('path', { d: `M${cx} 382 q 16 -18 7 -40`, cls: 'detail', 'stroke-width': 4, 'stroke-linecap': 'round', transform: `rotate(${a} ${cx} 382)` })), h('circle', { cx, cy: 382, r: 9, fill: 'var(--on)' })));
  const got = S.rig.ram.sticks.length, slots = Math.min(Math.max(S.rig.ram.slots || 2, got), 4);
  return h('svg', { viewBox: '0 0 720 540', cls: 'map blocks', role: 'group', 'aria-label': 'Map of your PC. Select a part to learn about it.' },
    ['M330 80 H420', 'M330 96 H420', 'M150 158 V300', 'M168 158 V300', 'M186 158 V300', 'M120 440 V470', 'M138 440 V470', 'M640 190 V470', 'M658 190 V470'].map((d) => h('path', { d, cls: 'trace' })),
    part('cpu', 4, 12, 340, 160, 28), part('ram', 404, 12, 312, 200, 22, h('g', { 'aria-hidden': 'true' }, Array.from({ length: slots }, (_, i) => h('rect', { x: 422 + i * 70, y: 124, width: 58, height: 70, rx: 4, fill: i < got ? 'var(--on)' : 'none', stroke: 'var(--on)', 'stroke-width': 3, 'stroke-dasharray': i < got ? null : '5 5' })))),
    part('gpu', 4, 290, 600, 158, 24, [fan(400), fan(512)]), part('disk', 4, 466, 340, 70, 24), part('board', 364, 466, 352, 70, 34));
}
function pickPart(p, keep) { S.part = p; render(); if (keep) document.querySelector('.part[aria-pressed=true]').focus({ preventScroll: true }); }
// Buttons that take someone straight to the place a step talks about.
const doAct = ([kind, id, label], first) => h('button', { cls: first ? 'btn' : 'btn quiet', onclick: () => (kind === 'page' ? show(id) : kind === 'link' ? go(id) : kind === 'shop' ? call('price', id).then((r) => go(r.links[0].url)).catch((e) => toast(e.message)) : attempt(() => call('screen', id))) }, label);
const steps = (x) => x.steps && h('ol', null, x.steps.map((t) => h('li', null, t)));
const copySteps = (x) => h('button', { cls: 'link small', onclick: () => call('copy', inUnit(x.title) + '\n' + x.steps.map((t, i) => `${i + 1}. ${t}`).join('\n')).then(() => toast('Steps copied')) }, 'Copy steps');
function issue(i, open) {
  return h('details', { cls: 'issue ' + i.level, open: open === true }, h('summary', null, h('span', null, inUnit(i.title)), h('span', { cls: 'row', style: 'gap:6px;flex-wrap:nowrap' }, i.level === 'bad' && h('span', { cls: 'tag now' }, 'Fix now'), i.cost && h('span', { cls: 'tag free' }, i.cost))),
    h('div', null, h('p', { cls: 'soft' }, i.why), i.steps ? steps(i) : h('p', null, i.fix), i.time && h('p', { cls: 'small soft', style: 'margin-top:8px' }, `Time: ${i.time.toLowerCase()}. Difficulty: ${i.skill.toLowerCase()}.`),
      h('div', { cls: 'acts' }, (i.actions || []).map((a, k) => doAct(a, k === 0)), h('button', { cls: 'btn quiet', onclick: () => boot() }, 'Check again'), i.steps && copySteps(i), i.level !== 'bad' && h('button', { cls: 'link small', onclick: async () => { await attempt(() => call('hide-issue', i.id, true), 'Hidden. Settings can bring it back.'); await analyze(); render(); } }, 'Hide this'))));
}
function overview() {
  const { health: H, balance: B } = S.a, p = S.part;
  const ex = p ? [h('h3', null, partState(p).name), h('p', null, ABOUT[p][1]), partState(p).iss.length ? h('p', { cls: 'soft' }, partState(p).iss.map((i) => inUnit(i.title)).join('. ') + '.') : null]
    : B.limiter ? [h('h3', null, B.title), h('p', null, B.text), h('p', { cls: 'small soft', style: 'margin-top:6px' }, 'Select any part above to learn what it does. ', isLap() && inChip() && [h('button', { cls: 'link small', onclick: () => show('cloud') }, 'Play from the cloud'), '. '], h('button', { cls: 'link small', onclick: async () => { S.set = await call('settings', { picture: S.set.picture === 'blocks' ? 'real' : 'blocks' }); render(); } }, S.set.picture === 'blocks' ? 'Switch to the realistic view' : 'Switch to the block view'))] : [h('h3', null, B.title), h('p', null, B.text)];
  const urgent = H.issues.filter((i) => i.level === 'bad').length;
  return [head(H.verdict, H.issues.length ? (() => { const n = H.issues.length, f = H.issues.filter((i) => i.cost === 'Free').length; return `${urgent ? `${urgent} urgent. ` : ''}${n === 1 ? `One thing to look at${f ? ', and it is free' : ''}.` : `${n} things to look at${f === n ? ', all free' : f ? `, ${f} of them free` : ''}.`}`; })() : 'No problems found on this PC.', h('div', { cls: 'row' }, resPick(), h('button', { cls: 'btn quiet', onclick: () => boot() }, 'Scan again'), urgent > 0 && h('button', { cls: 'btn', onclick: () => show('fix') }, 'Fix it now'))),
    !S.set.shapeSeen && shapeCard(), wingBar(),
    h('div', { cls: 'over' }, h('div', null, S.set.picture === 'blocks' ? blockMap() : rigMap(), h('div', { cls: 'explain' }, ex, p && h('button', { cls: 'link small', onclick: () => { S.part = null; render(); } }, 'Show what is limiting my games'))),
      h('div', null, S.a.score && h('div', { cls: 'score' }, h('div', { cls: 'gauge-top' }, h('div', null, h('h2', null, S.a.score.tier), h('div', { cls: 'small' }, S.a.score.text)), h('div', { cls: 'num' }, h('div', { cls: 'big' }, S.a.score.points), h('div', { cls: 'small' }, 'out of 1,000'))), h('button', { cls: 'btn', onclick: shareRig }, 'Share my rig')), h('h2', null, 'What to fix'), h('div', { style: 'margin-top:10px' }, H.issues.length ? H.issues.map((i) => issue(i)) : h('p', { cls: 'soft' }, 'Nothing right now. Check Upgrades if you want more speed.')), h('p', { style: 'margin-top:14px' }, h('button', { cls: 'link', onclick: () => show('fix') }, 'Something else feels wrong?')))),
    B.known && h('section', null, h('h2', null, `Bottleneck at ${S.res}`), h('p', { cls: 'soft', style: 'margin-bottom:6px' }, 'Frames per second each part could manage alone in a demanding game. The shorter bar is what you feel.'),
      [['Graphics card can draw', B.gpuFps, 'gpu'], ['Processor can feed', B.cpuFps, 'cpu']].map(([n, f, c]) => h('div', { cls: 'stat', style: `max-width:680px;--c:var(--${c})` }, h('div', null, h('span', null, n), h('span', null, `about ${f} fps`)), h('div', { cls: 'bar' }, h('i', { style: `width:${Math.min(100, f / Math.max(B.gpuFps, B.cpuFps) * 100)}%` })))),
      h('p', { cls: 'small soft', style: 'margin-top:12px' }, 'This is an estimate from benchmark averages. For a measured answer, use "Check while I play" on the Temps page.'))];
}

// ---- Temps ----
function spark(key, max, col) {
  const pts = S.hist.slice(-90), n = 90, w = 400, hh = 74;
  const xy = pts.map((p, i) => (p[key] == null ? null : `${((n - pts.length + i) / (n - 1) * w).toFixed(1)},${(hh - 4 - Math.min(p[key], max) / max * (hh - 10)).toFixed(1)}`)).filter(Boolean);
  return h('svg', { viewBox: `0 0 ${w} ${hh}`, preserveAspectRatio: 'none', cls: 'chart', 'aria-hidden': 'true' }, [0.25, 0.5, 0.75].map((f) => h('line', { x1: 0, x2: w, y1: hh * f, y2: hh * f, stroke: 'var(--lift)' })), h('polyline', { points: xy.join(' '), fill: 'none', stroke: col, 'stroke-width': 3, 'vector-effect': 'non-scaling-stroke' }));
}
const stat = (n, v, t) => h('div', { cls: 'stat' }, h('div', null, h('span', null, n), h('span', null, t || pct(v))), h('div', { cls: 'bar' }, h('i', { style: `width:${Math.min(100, v || 0)}%` })));
function tempsLive() {
  const L = S.live;
  if (!L) return [h('div', { cls: 'notice' }, h('h3', null, S.err ? 'Live sensors are not available' : 'Starting the sensors'), S.err ? [h('p', { cls: 'soft' }, 'Everything else in RigWingman still works. To bring the readings back:'), h('ul', null, ['Close other hardware monitors, because two can block each other. Then press Try again.', 'If your antivirus showed a message about RigWingman or PowerShell, allow it.', 'Restart the PC, then open RigWingman again.'].map((t) => h('li', null, t))), h('p', { cls: 'small soft', style: 'margin-top:8px' }, `Windows said: ${S.err}`), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => { S.err = null; attempt(() => call('retry-sensors')); render(); } }, 'Try again'))] : h('p', { cls: 'soft' }, 'The first reading takes a few seconds.'))];
  const g = (name, part, t, kind, key, rows) => h('div', { cls: 'panel', style: `--c:var(--${kind})` }, h('div', { cls: 'gauge-top' }, h('div', null, h('h2', null, name), h('div', { cls: 'soft small' }, part)), h('div', { cls: 'num' }, h('div', { cls: `big t-${level(kind, t) || ''}` }, t == null ? '--' : deg(t)), h('div', { cls: 'small soft' }, t == null ? 'No reading' : WORD[level(kind, t)]))), spark(key, 100, `var(--t${kind})`), h('div', { cls: 'small soft' }, 'Last 3 minutes'), rows);
  return [h('div', { cls: 'gauges' },
    g('Processor', short(S.rig.cpu.name), L.cpuTemp, 'cpu', 'cpuTemp', [stat('Load', L.cpuLoad), stat('Busiest core', L.cpuMaxCore), L.cpuPower && h('div', { cls: 'stat' }, h('div', null, h('span', null, 'Power'), h('span', null, Math.round(L.cpuPower) + ' W')))]),
    g('Graphics card', short(L.gpuName || (S.rig.gpu || {}).name), L.gpuTemp, 'gpu', 'gpuTemp', [stat('Load', L.gpuLoad), L.vramLoad != null && stat('Graphics memory', L.vramLoad, L.vramTotal ? `${(L.vramUsed / 1024).toFixed(1)} of ${(L.vramTotal / 1024).toFixed(0)} GB` : null), L.gpuPower && h('div', { cls: 'stat' }, h('div', null, h('span', null, 'Power'), h('span', null, Math.round(L.gpuPower) + ' W')))]),
    h('div', { cls: 'panel', style: '--c:var(--ram)' }, h('h2', null, 'Memory and drives'), stat('Memory in use', L.ramLoad), L.drives.map((d) => h('div', { cls: 'stat' }, h('div', null, h('span', null, short(d.name)), h('span', { cls: `t-${level('disk', d.temp) || ''}` }, deg(d.temp)))))),
    h('div', { cls: 'panel', style: '--c:var(--board)' }, h('h2', null, 'Fans'), L.fans.length ? L.fans.map((f) => h('div', { cls: 'stat' }, h('div', null, h('span', { cls: 'fanrow' }, spinner(/gpu/i.test(f.name) ? 'gpufan' : 'fan-cyan', turnFor(f.rpm)), f.name), h('span', null, `${f.rpm.toLocaleString()} rpm`)))) : h('p', { cls: 'soft', style: 'margin-top:8px' }, 'No fan speeds reported. Some boards and laptops keep them private.')))];
}
function recorder() {
  const r = S.result;
  return h('section', null, h('h2', null, 'Check while I play'), S.session ? h('div', { cls: 'row' }, h('p', null, 'Recording. Play for a few minutes, then come back here. ', h('b', { id: 'clock' }, clock())), h('button', { cls: 'btn', onclick: stop }, 'Stop and show result'))
    : [h('p', { cls: 'soft' }, 'Start this, play your game for five minutes, then stop. RigWingman measures which part ran out of power.'), h('button', { cls: 'btn', style: 'margin-top:12px', disabled: !S.live, onclick: async () => { try { await call('session', true); S.session = Date.now(); S.result = null; render(); } catch (e) { toast(e.message); } } }, 'Start recording')],
    r && h('div', { cls: 'notice', style: 'margin-top:18px', role: 'status' }, h('h3', null, r.title), h('p', null, r.text), (r.side || []).map((x) => h('p', { cls: 't-warn' }, inUnit(x))), r.stats && h('p', { cls: 'small soft', style: 'margin-top:8px' }, `Average load: graphics card ${pct(r.stats.gpuLoad)}, processor ${pct(r.stats.cpuLoad)}. Highest temperature: graphics card ${deg(r.stats.gpuTemp)}, processor ${deg(r.stats.cpuTemp)}.`)));
}
const clock = () => { const s = Math.floor((Date.now() - S.session) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
async function stop() { try { S.result = await call('session', false); } catch (e) { toast(e.message); } S.session = null; render(); }
function cpuHelp() {
  const L = S.live; if (!L || L.cpuTemp != null || S.demo) return null;
  if (L.driver === false) return h('div', { cls: 'notice' }, h('h3', null, 'Processor temperature needs one free add-on'), h('p', { cls: 'soft' }, 'Windows does not share this reading by itself. PawnIO is the signed driver that monitoring tools use to get it. Install it, then restart RigWingman as administrator.'), h('p', { cls: 'soft' }, 'Do you play Counter-Strike on FACEIT? Skip this one: its anti-cheat blocks PawnIO for now.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => go('https://pawnio.eu/') }, 'Open the PawnIO website')));
  if (!S.rig.admin) return h('div', { cls: 'notice' }, h('h3', null, 'Processor temperature needs administrator access'), h('p', { cls: 'soft' }, 'Windows will ask you to approve this. RigWingman only reads sensors.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => call('restart-admin').catch((e) => toast(e.message)) }, 'Restart as administrator')));
  return h('div', { cls: 'notice' }, h('h3', null, 'This processor is not reporting its temperature'), h('p', { cls: 'soft' }, 'The sensor library may not support this model yet. Your BIOS screen shows the reading.'));
}
const temps = () => [head('Temps', inUnit('Under 80°C while gaming is comfortable for a processor or graphics card.'), overlayButton()), h('div', { id: 'live' }, tempsLive()), h('div', { id: 'help' }, cpuHelp()), fpsBlock(), recorder(), historyBlock(), sensorsBlock()];

// ---- Games ----
const LV = [['max', 'Maximum', 'var(--good)'], ['high', 'High', 'var(--gpu)'], ['med', 'Medium', 'var(--ram)'], ['low', 'Low', 'var(--warn)'], ['try', 'Worth a try', 'var(--disk)'], ['no', 'Below minimum', 'var(--bad)']];
async function loadGames() { try { S.games = await call('games', S.res); } catch (e) { S.games = []; toast(e.message); } if (S.page === 'games') paintGames(); }
function gameRow(g) {
  const key = (g.appid || '') + g.name, open = S.open === key, v = g.verdict, a = g.asks || {}, req = (x) => [x && x.cpu, x && x.gpu].filter(Boolean).join(', ') || 'Not listed';
  return [h('button', { cls: 'game v-' + v.level, 'aria-expanded': String(open), 'aria-label': `${g.name}: ${v.label}${v.fps ? `, about ${v.fps} fps` : ''}`, onclick: () => { S.open = open ? null : key; paintGames(); } },
    h('span', { cls: 'art' }, h('img', { src: wideOf(g), alt: '', loading: 'lazy', cls: 'drawn2' }), h('span', null, g.name), g.image && h('img', { src: g.image, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() })),
    h('span', { cls: 'gbody' }, h('b', null, g.name), h('span', { cls: 'gline' }, h('span', { cls: 'v v-' + v.level }, v.label), h('span', { cls: 'fpsn' }, v.fps ? `~${v.fps}` : '', v.fps && h('span', { cls: 'small soft' }, ' fps'))),
      h('span', { cls: 'gline small soft' }, h('span', null, g.installed ? 'Installed' : g.own ? 'Added by you' : ''), h('span', null, g.price || '', g.off > 0 && h('b', { cls: 't-good' }, ` ${g.off}% off`))))),
  open && h('div', { cls: 'gopen withbg v-' + v.level }, g.appid && !g.locked && picture([`https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/library_hero.jpg`, g.image].filter(Boolean), 'gback'), h('div', { cls: 'gfront' }, h('h3', null, g.name), v.notes.map((n) => h('p', null, n)), h('div', { cls: 'reqs' }, h('span', null, 'Minimum'), h('span', null, req(a.min)), h('span', null, 'Recommended'), h('span', null, req(a.rec)), h('span', null, 'Memory'), h('span', null, `${g.ram[0] || '?'} GB minimum, ${g.ram[1] || '?'} GB recommended`), h('span', null, 'Space needed'), h('span', null, g.gb ? `${g.gb} GB` : 'Not listed'), v.limiter && [h('span', null, 'Your limit'), h('span', null, `Your ${v.limiter}`)], h('span', null, 'Source'), h('span', null, g.live ? 'Current Steam store page' : 'Built-in list')), bestBlock(g), g.appid && pictures(g.appid, g.name),
    h('div', { cls: 'acts' }, ['low', 'try', 'no'].includes(v.level) && [onCloud(g.name) && h('button', { cls: 'btn', onclick: () => cloudGo('xbox', onCloud(g.name).id) }, 'Play it from the cloud'), h('button', { cls: 'btn quiet', onclick: () => show(isLap() ? 'build' : 'planner') }, isLap() ? 'Plan a PC that runs it' : 'See what would fix this')], g.appid && !g.locked && h('button', { cls: 'btn quiet', onclick: () => go(`https://store.steampowered.com/app/${g.appid}`) }, 'Open on Steam'), g.own && h('button', { cls: 'link', onclick: async () => { await attempt(() => call('remove-game', g.name, g.appid), `${g.name} removed`); S.games = null; loadGames(); } }, 'Remove from my list'))))];
}
function paintGames() {
  const box = $('#glist'); if (!box) return;
  if (!S.games) { box.replaceChildren(h('p', { cls: 'soft' }, 'Checking games')); return; }
  const c = Object.fromEntries(LV.map(([k]) => [k, S.games.filter((g) => g.verdict.level === k).length])), ok = c.max + c.high + c.med + c.low + c.try;
  const list = S.games.filter((g) => (S.filter === 'mine' ? g.installed : true) && g.name.toLowerCase().includes(S.q.toLowerCase()));
  const order = { max: 0, high: 1, med: 2, low: 3, try: 4, no: 5, unknown: 6 };
  list.sort((a, b) => (order[a.verdict.level] - order[b.verdict.level]) || a.name.localeCompare(b.name));
  box.replaceChildren(S.games.length && S.games.every((g) => g.verdict.level === 'unknown') ? h('div', { cls: 'notice' }, h('h3', null, 'RigWingman does not recognize your graphics card or processor'), h('p', { cls: 'soft' }, 'Pick the closest match in Settings and every game gets an answer.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => show('settings') }, 'Open Settings'))) : h('h2', null, `Your PC can run ${ok} of these ${S.games.length} games at ${S.res}`), h('div', { cls: 'spread', 'aria-hidden': 'true' }, LV.map(([k, , col]) => c[k] > 0 && h('div', { style: `flex:${c[k]};background:${col}` }))), h('div', { cls: 'lkey' }, LV.map(([k, n, col]) => c[k] > 0 && h('span', null, h('i', { cls: 'dot', style: `background:${col}` }), `${n}: ${c[k]}`))), c.no >= 6 && h('div', { cls: 'notice', style: 'margin-top:16px' }, h('h3', null, 'Your PC is too small for some of these. You can still play them'), h('p', { cls: 'soft' }, 'Cloud gaming runs the game on a strong computer far away and sends you the picture. Look for the blue button on a game, or see everything that works that way.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => show('cloud') }, 'See cloud gaming'))),
    list.length ? h('div', { cls: 'cards' }, list.map(gameRow)) : h('p', { cls: 'soft', style: 'margin-top:18px' }, S.filter === 'mine' ? 'No installed Steam games match.' : 'Not in this list. Press Search Steam to check any game.'),
    h('p', { cls: 'small soft', style: 'margin-top:16px' }, 'Frame rates are estimates at high settings. They compare your parts with the recommended specs, which usually aim for 60 fps at 1080p. Real results vary by scene and settings.'));
}
async function searchSteam() {
  if (!S.q.trim()) return toast('Type a game name first');
  const box = $('#gsearch'); box.replaceChildren(h('p', { cls: 'soft' }, 'Searching Steam'));
  try {
    const r = await call('game-search', S.q);
    box.replaceChildren(r.length ? h('div', { cls: 'notice' }, h('h3', null, 'Which one?'), h('div', { cls: 'row' }, r.map((g) => h('button', { cls: 'btn quiet', onclick: async () => {
      try { const x = await call('game-check', g.id, S.res); S.games = [x, ...(S.games || []).filter((y) => y.appid !== x.appid)]; S.open = x.appid + x.name; S.q = x.name; S.filter = 'all'; render(); } catch (e) { toast(e.message); }
    } }, g.name)))) : h('p', { cls: 'soft' }, 'Steam has no game by that name.'));
  } catch { box.replaceChildren(h('div', { cls: 'notice' }, h('h3', null, 'Steam could not be reached'), h('p', { cls: 'soft' }, 'Check your internet connection, or see if store.steampowered.com opens in your browser. Steam also goes down for upkeep most Tuesdays.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: searchSteam }, 'Try again')))); }
}
function games() {
  setTimeout(() => (S.games ? paintGames() : loadGames()));
  return [head('Can I run it', null, resPick()), h('form', { cls: 'row', style: 'margin-bottom:16px', onsubmit: (e) => { e.preventDefault(); searchSteam(); } }, h('input', { type: 'search', 'aria-label': 'Game name', placeholder: 'Find a game', value: S.q, style: 'flex:1;max-width:380px', oninput: (e) => { S.q = e.target.value; paintGames(); } }), h('button', { cls: 'btn' }, 'Search Steam'), h('div', { cls: 'seg', role: 'group', 'aria-label': 'Show' }, [['all', 'All'], ['mine', 'Installed']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(S.filter === k), onclick: () => { S.filter = k; render(); } }, n)))), h('div', { id: 'gsearch' }), h('div', { id: 'glist' }, h('p', { cls: 'soft' }, 'Checking games')), addGame()];
}

// ---- Upgrades ----
function priceBox(name) {
  const p = S.prices[name];
  if (!p) { S.prices[name] = 'wait'; call('price', name).then((r) => { S.prices[name] = r; }).catch(() => { S.prices[name] = { links: [], posts: [], note: 'Prices could not be loaded.' }; }).finally(() => { const e = document.querySelector(`[data-price="${CSS.escape(name)}"]`); if (e) e.replaceWith(priceBox(name)); }); }
  const r = p && p !== 'wait' ? p : null;
  return h('div', { 'data-price': name }, !r ? h('span', { cls: 'soft small' }, 'Looking for sales') : [
    r.store && h('div', null, h('button', { cls: 'btn', onclick: () => go(r.store.url) }, `${money(r.store.price)} at ${r.store.store}`), r.store.was && h('div', { cls: 'small t-good' }, `On sale, was ${money(r.store.was)}`)),
    r.posts.map((d) => h('div', { cls: 'small' }, h('span', { cls: 't-good' }, d.price ? `Sale: ${d.price} ` : 'Sale '), h('button', { cls: 'link', onclick: () => go(d.link) }, `on ${d.source}`))), r.note && h('div', { cls: 'small soft' }, r.note),
    h('div', { cls: 'small soft' }, 'Check today\u2019s price'), h('div', { cls: 'stores small' }, r.links.map((l) => h('button', { cls: 'link', onclick: () => go(l.url) }, l.store)))]);
}
// A graphics card in a box next to a laptop or handheld. The port, the cost and the lost speed come before the sales talk.
function outsideBlock() {
  const o = S.a.outside; if (!o || !o.list.length) return null; const thing = o.hand ? 'handheld' : 'laptop', best = o.list[0];
  const port = o.port === true ? ['good', `Your ${thing} can do this`, o.hand ? `The ${o.hand} has a USB4 port for it.` : 'Windows shows a Thunderbolt or USB4 port. It is the USB-C port with a small lightning sign, or 40 next to it.'] : o.port === false ? ['bad', `Your ${thing} cannot do this`, o.hand ? `The USB-C port of the ${o.hand} is too slow for it. Please do not buy a box for this one.` : 'Windows shows no Thunderbolt or USB4 port, and a normal USB-C port does not work. Please do not buy a box for this one.'] : ['warn', 'Check your port first', `Look for Thunderbolt, USB4 or OCuLink in the specifications of your exact model. A normal USB-C port does not work.`];
  return h('section', { cls: 'out10' }, h('h2', null, 'A graphics card outside your ' + thing), h('p', { cls: 'soft', style: 'margin:4px 0 14px' }, `The card sits in a box on your desk and one cable connects it. At home you play like on a desktop, and you can still take the ${thing} with you.`),
    h('div', { cls: 'outport p-' + port[0] }, h('b', null, port[1]), h('p', null, port[2])),
    o.port !== false ? [h('div', { cls: 'outcards' }, o.list.map((x, i) => h('div', null, h('span', { cls: 'small soft' }, i ? 'Cheaper' : 'Best for the money'), h('h3', null, short(x.name)), h('p', null, `About ${x.fps} fps in demanding games at ${o.res}, instead of ${o.now}.`), h('p', { cls: 'small soft' }, `The card costs about ${money(x.usd)}.`), priceBox(x.name)))),
      h('div', { cls: 'reqs', style: 'margin-top:16px' }, h('span', null, 'The box'), h('span', null, `${money(o.box[0])} to ${money(o.box[1])}. Cheap ones need a power supply of their own, about $60 more.`), h('span', null, 'All together'), h('span', null, `About ${money(o.total[0])} to ${money(o.total[1])} with the ${short(best.name)}.`), h('span', null, 'What you lose'), h('span', null, `${o.lose[0]} to ${o.lose[1]}% of the card\u2019s speed, because the cable is slower than a slot. It is already taken off above.`), h('span', null, 'Is it worth it?'), h('span', null, 'Yes if you want one machine for everything. If it would stay on a desk anyway, a desktop gives you more for the same money.')),
      h('details', { cls: 'issue plain', style: 'margin-top:14px' }, h('summary', null, 'How to set it up, step by step'), h('div', null, h('ol', null, [`Before you buy, search the web for your exact model and \u201ceGPU\u201d. Some makers block it.`, 'Turn everything off. Put the card in the box and plug in its power cables until they click.', `Connect the box to the Thunderbolt or USB4 port with the cable that came with it. Other USB-C cables are often too slow.`, `Plug in the ${thing}\u2019s own charger too, unless the box says it charges.`, 'Start Windows, and allow the new device if Windows asks.', 'Install the driver from NVIDIA, AMD or Intel, then restart.', 'Plug a monitor into the card itself. Sending the picture back to the built-in screen costs more speed.', 'Shut down before you unplug it, unless the maker says you can pull it out while it runs.'].map((t) => h('li', null, t)))))] : h('div', { cls: 'row', style: 'margin-top:14px' }, h('button', { cls: 'btn', onclick: () => show('cloud') }, 'Play from the cloud instead'), h('button', { cls: 'btn quiet', onclick: () => show('build') }, 'Plan a gaming PC')),
    h('p', { cls: 'small soft', style: 'margin-top:12px' }, `Prices are from ${o.when}. Frame rates are estimates.`));
}
function upgradesPage() {
  const u = S.a.upgrades, freeFix = S.a.health.issues.filter((i) => i.cost === 'Free' && ['gpu', 'screen'].includes(i.part));
  let t; const set = (v) => { S.budget = v; clearTimeout(t); t = setTimeout(async () => { await analyze(); render(); }, 250); };
  return [head('Upgrades', 'What to keep, what to fix and what to buy, for every part inside this PC.', resPick()),
    !isLap() && h('div', { cls: 'row', style: 'margin-bottom:8px' }, h('label', { for: 'bud' }, 'Most I would spend on one part'), h('input', { id: 'bud', type: 'range', min: 150, max: 2000, step: 50, value: S.budget || 2000, style: 'width:240px;accent-color:var(--thue)', oninput: (e) => { $('#budv').textContent = money(e.target.value); }, onchange: (e) => set(+e.target.value) }), h('b', { id: 'budv' }, money(S.budget || 2000))),
    partsBlock(), outsideBlock(), freeFix.length ? h('section', null, h('h2', null, 'Free fixes for games'), freeFix.map((i) => issue(i))) : null,
    u.groups.filter((g) => ['gpu', 'cpu'].includes(g.part) && !S.a.parts.list.some((x) => x.id === g.part && x.buy.length)).map((g) => h('section', null, h('div', { cls: 'row' }, h('h2', null, g.title), g.first && h('span', { cls: 'tag free' }, 'Start here')), h('p', { cls: 'soft', style: 'margin:4px 0 12px' }, g.why),
      g.items.map((i) => h('div', { cls: 'up', style: `--c:var(--${g.part})` }, h('div', null, h('h3', null, i.name), h('div', { cls: 'soft' }, i.tag), h('p', { cls: 'small', style: 'margin-top:4px' }, i.detail), h('div', { cls: 'stores small' }, h('button', { cls: 'link', onclick: () => watchPart(i.name, Math.round((i.usd || S.budget || 300) * 0.9)) }, `Watch for a sale under ${money(Math.round((i.usd || S.budget || 300) * 0.9))}`)), i.wasted && h('p', { cls: 'small t-warn' }, 'Your current processor cannot keep this card fully busy.')),
        h('div', null, i.gain != null && [h('div', { cls: 'gain' }, `+${i.gain}%`), h('div', { cls: 'small soft' }, `about ${i.fps} fps in demanding games`)], i.usd && h('div', { cls: 'small soft' }, `Typical price ${money(i.usd)}`)), priceBox(i.name))))),
    u.note && h('div', { cls: 'notice', style: 'margin-top:28px' }, h('p', null, u.note), isLap() && h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => show('cloud') }, 'Play bigger games from the cloud'), h('button', { cls: 'btn quiet', onclick: () => show('build') }, 'Plan a gaming PC'))),
    h('p', { cls: 'small soft', style: 'margin-top:24px' }, `Processor and graphics card prices are from ${u.priceDate}, storage and memory from ${S.a.parts.when}. They move often, so check today\u2019s price before buying.${isLap() ? '' : ' Measure the space in your case for a new card.'}`)];
}

// ---- Deals ----
let dealKind = 'All';
function dealsPage(force) {
  const box = h('div', null, h('p', { cls: 'soft' }, 'Loading today\u2019s deals'));
  const paint = (f) => {
    const kinds = ['All', ...new Set(f.items.map((d) => d.kind))]; if (!kinds.includes(dealKind)) dealKind = 'All'; const list = f.items.filter((d) => dealKind === 'All' || d.kind === dealKind);
    const ago = (t) => { const x = (Date.now() - t) / 36e5; return x < 1 ? 'Just now' : x < 24 ? `${Math.floor(x)} h ago` : `${Math.floor(x / 24)} d ago`; };
    box.replaceChildren(f.failed.length ? h('p', { cls: 't-warn', style: 'margin-bottom:12px' }, `Could not reach ${f.failed.join(' and ')}. ${f.saved ? `These were saved ${new Date(f.saved).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Refresh to try again.'}`, ' ', h('button', { cls: 'link', onclick: () => { show('net'); findWhy(); } }, 'Find out why')) : '', h('div', { cls: 'row', style: 'margin-bottom:14px' }, kinds.length > 2 && kinds.map((k) => h('button', { cls: 'btn quiet', 'aria-pressed': String(dealKind === k), onclick: () => { dealKind = k; paint(f); } }, k))),
      ...(list.length ? list.map((d) => h('div', { cls: 'deal' }, h('span', { cls: 'price' + (d.price ? '' : ' none') }, d.price || 'See deal'), h('div', null, h('button', { cls: 'link', onclick: () => go(d.link) }, d.title), h('div', { cls: 'small soft' }, `${d.kind}, from ${d.source}`)), h('span', { cls: 'small soft' }, ago(d.date)))) : f.failed.length ? [] : [h('p', { cls: 'soft' }, 'No PC part deals posted in the last two weeks.')]));
  };
  call('deals', !!force).then(paint).catch((e) => box.replaceChildren(h('p', { cls: 't-warn' }, e.message)));
  return [head('Deals', 'PC part sales posted by Tom\u2019s Hardware and Slickdeals in the last two weeks. Prices can end without notice.', h('button', { cls: 'btn quiet', onclick: () => main.replaceChildren(...dealsPage(true).flat(9).filter(Boolean)) }, 'Refresh')), box, watchBlock(),
    h('section', null, h('h2', null, 'Live store prices'), h('p', { cls: 'soft' }, S.hasKey ? 'Best Buy prices are on. They show beside each suggestion on the Upgrades page.' : 'Optional. Best Buy gives out free keys that let apps show its prices. Press Get a free key, sign up there with your email, copy the key they send you, and paste it here.'),
      h('form', { cls: 'row', style: 'margin-top:12px', onsubmit: async (e) => { e.preventDefault(); const v = e.target.k.value; try { S.hasKey = await call('save-key', v); S.prices = {}; toast(S.hasKey ? 'Key saved on this PC' : 'Key removed'); render(); } catch (x) { toast(x.message); } } }, h('input', { type: 'password', name: 'k', 'aria-label': 'Best Buy key', placeholder: S.hasKey ? 'Leave empty to remove the key' : 'Paste your key', style: 'width:300px' }), h('button', { cls: 'btn quiet' }, S.hasKey ? 'Update key' : 'Save key'), !S.hasKey && h('button', { type: 'button', cls: 'link', onclick: () => go('https://developer.bestbuy.com/') }, 'Get a free key')))];
}

// ---- Parts ----
function specs() {
  const r = S.rig;
  return [['Processor', [['Name', tidy2(r.cpu.name)], ['Cores', r.cpu.cores && `${r.cpu.cores} cores, ${r.cpu.threads} threads`], ['Gaming score', r.cpu.match && `${Math.round(r.cpu.match.score)} of 100${r.cpu.match.est ? ' (estimate)' : ''}`]]],
    ...r.gpus.map((g) => ['Graphics', [['Name', tidy2(g.name)], ['Memory', g.vramGB && `${g.vramGB} GB${/iris|uhd|hd graphics|vega|radeon\(?(tm)?\)? graphics/i.test(g.name) ? ', borrowed from your main memory' : ''}`], ['Driver', g.driver && `${g.driver}, ${g.driverDate || 'no date'}`], ['Display', g.width && `${g.width} x ${g.height} at ${g.hz} Hz`]]]),
    ['Memory', [['Total', `${r.ram.totalGB} GB ${r.ram.kind || ''}`], ...r.ram.sticks.map((s, i) => [`Stick ${i + 1}`, [`${s.gb} GB`, s.maker, s.part].filter(Boolean).join(' ') + (s.running ? `, ${s.running} MT/s` : '')]), ['Free slots', r.ram.slots ? String(Math.max(0, r.ram.slots - r.ram.sticks.length)) : null]]],
    ['Motherboard', [['Maker', r.board.maker], ['Model', r.board.model], ['BIOS', r.board.bios && `${r.board.bios}, ${r.board.biosDate || 'no date'}`]]],
    ['Drives', [...r.disks.map((d) => [d.media && d.media !== 'Unspecified' ? d.media : 'Drive', `${d.name}, ${d.sizeGB} GB, ${String(d.health).toLowerCase()}`]), ...r.volumes.map((v) => [v.id, `${v.freeGB} GB free of ${v.sizeGB} GB`])]],
    ['Windows', [['Version', r.system.os && `${r.system.os} (${r.system.build})`], ['PC', pcName(r.system)], ['Running for', r.system.uptimeHours && (r.system.uptimeHours >= 48 ? `${Math.round(r.system.uptimeHours / 24)} days` : `${Math.round(r.system.uptimeHours)} hours`)]]]].map(([t, l]) => [t, l.filter((x) => x[1])]);
}
const parts = () => [head('My parts', null, h('div', { cls: 'row' }, h('button', { cls: 'btn quiet', onclick: () => attempt(() => call('save-report', S.res)).then((ok) => ok && toast('Report saved')) }, 'Save full report'), h('button', { cls: 'btn', onclick: () => call('copy', specs().map(([t, l]) => t + '\n' + l.map((x) => `  ${x[0]}: ${x[1]}`).join('\n')).join('\n')).then(() => toast('Parts list copied')) }, 'Copy parts list'))),
  h('div', { cls: 'specs' }, specs().map(([t, l]) => h('div', { cls: 'panel spec9', style: `--c:var(--${{ Processor: 'cpu', Graphics: 'gpu', Memory: 'ram', Motherboard: 'board', Drives: 'disk' }[t] || 'edge'})` }, drawn({ Processor: 'cpu', Graphics: 'gpu', Memory: 'ram', Motherboard: 'board', Drives: 'disk' }[t] || 'win', 76), h('h2', null, t), h('dl', null, l.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))))), S.rig.errors && S.rig.errors.length ? h('p', { cls: 'small soft', style: 'margin-top:18px' }, `Windows did not answer everything: ${S.rig.errors.join('; ')}`) : null];

// The first time RigWingman opens, it says what it found and where to go. After that it opens on the chosen page.
function hello() {
  const s = S.a.score, r = S.rig, n = S.a.health.issues.length, free = S.a.health.issues.filter((i) => i.cost === 'Free').length, off = (id) => { S.hello = false; S.set.shapeSeen = true; call('settings', { welcomed: true, shapeSeen: true }).catch(() => {}); show(isOff(id) ? 'overview' : id); };
  const runs = h('p', { cls: 'soft' }, 'Checking popular games'); call('games', S.res).then((g) => { const ok = g.filter((x) => !['no', 'unknown'].includes(x.verdict.level)).length; runs.textContent = ok ? `It can run ${ok} of the ${g.length} games checked at ${S.res}.` : 'Search any game to see if it runs.'; }).catch(() => { runs.textContent = 'Search any game to see if it runs.'; });
  const way = (id, title, text) => h('button', { cls: 'way', style: `--c:var(--${{ overview: 'warn', games: 'good', library: 'gpu' }[id]})`, onclick: () => off(id) }, h('b', null, title), text);
  return h('div', { cls: 'hello' }, h('div', { cls: 'hrig' }, h('div', { cls: 'grow' }, h('h1', null, s ? s.tier : 'Your PC is scanned'), h('p', null, [r.gpu && short(r.gpu.name), short(r.cpu.name), r.ram.totalGB && `${Math.round(r.ram.totalGB)} GB memory`].filter(Boolean).join(', ')), s && h('p', { cls: 'soft' }, s.text)), s && h('div', { cls: 'num' }, h('div', { cls: 'big' }, s.points), h('div', { cls: 'small' }, 'out of 1,000'))),
    shapeCard(true), sizeHello(),
    h('section', { cls: 'hlink', id: 'hgames', hidden: isOff('library') || null }, h('h2', null, 'Let us connect your games'), h('p', { cls: 'soft' }, 'Pick a place you play and follow the steps. They tick themselves. You can skip this and do it later from your library.'), lkStart()), h('h2', null, 'Ready? Where do you want to start?'), h('div', { cls: 'ways' }, way('overview', n ? `Fix ${n} thing${n > 1 ? 's' : ''}` : 'See my PC', h('p', { cls: 'soft' }, n ? `${free ? `${free} cost${free > 1 ? '' : 's'} nothing. ` : ''}Each one has steps to follow.` : 'Nothing needs fixing. Look at every part and its temperature.')), way('games', 'Can I run it?', runs), way('library', 'Play my games', h('p', { cls: 'soft' }, 'Steam, Xbox, Epic and more in one place, with achievements for every game.'))),
    h('div', { cls: 'row' }, s && h('button', { cls: 'btn', onclick: shareRig }, 'Share my rig')), h('p', { cls: 'small soft' }, 'Your scan stays on this PC. No account is needed.'));
}
function render() { if (!S.a || S.hello) return; main.dataset.page = S.page; dressPage(); if (S.page === 'overview') main.dataset.level = S.a.health.level; else delete main.dataset.level; main.replaceChildren(...[tabs(), shut9(S.page) ? offPage(S.page) : ({ overview, temps, games, upgrades: upgradesPage, build: buildPage, deals: dealsPage, parts, planner: plannerPage, tune: tunePage, speed: speedPage, settings: settingsPage, fix: fixPage, ask: askPage, net: netPage, library: libraryPage, clips: clipsPage, vpn: vpnPage, power: powerPage, fans: fansPage, charts: chartsPage, mods: modsPage, guard: guardPage, friends: friendsPage, chat: chatPage, dms: dmsPage, journey: journeyPage, me: mePage, town: townPage, videos: videosPage, news: newsPage, disc: discPage, help: helpPage, top: topPage, pads: padsPage, kit: kitPage, devices: devicesPage, cloud: cloudPage, homes: homesPage, saves: savesPage, changes: changesPage, quests: questsPage, prizes: prizesPage, updates: updatesPage, fit: fitPage, code: codePage, linux: linuxPage, tor: privacyPage })[S.page]()].flat(9).filter(Boolean));  if (typeof mateDraw === 'function') { mateDraw(); if (mateSay && mateAt !== S.page) { mateSay = null; mateDraw(); } if (mateAt !== S.page) { mateAt = S.page; setTimeout(() => { if (mateAt === S.page) mateTip(S.page); }, 900); } } }
async function boot(page) {
  if (typeof page === 'string') S.page = page;
  if (S.page) nav(); main.replaceChildren(h('div', { cls: 'center', role: 'status' }, h('div', { cls: 'brand', style: 'padding:0' }, mark()), h('h1', null, 'Looking inside your PC'), h('p', { cls: 'soft' }, 'This takes about ten seconds. Nothing on your PC is changed.')));
  try { const r = await call('scan'); Object.assign(S, { rig: r.rig, live: r.live || S.live, err: r.sensorError, demo: r.demo, hasKey: r.hasKey, budget: r.budget, set: r.settings, watch: r.watch, overlay: r.overlay, version: r.version, res: S.res || r.rig.nativeRes, games: null }); applyLook(); await needLooks(); await analyze(); if (r.woke) { if (PAGES.some((p) => p[0] === r.woke.page)) S.page = r.woke.page; askLog = r.woke.log; } if (S.page === null) S.page = isOff(S.set.home) ? 'overview' : S.set.home; call('power-get').then((p) => { mode = p.mode; nav(); }).catch(() => {}); nav(); if (r.settings.welcomed) render(); else { main.replaceChildren(hello()); S.hello = true; } } catch (e) { main.replaceChildren(h('div', { cls: 'center' }, h('h1', null, 'The scan did not finish'), h('p', null, 'Try these in order:'), h('ol', null, ['Press Scan again. A busy PC sometimes needs a second go.', 'If your antivirus showed a message about RigWingman or PowerShell, allow it.', 'Restart the PC, then open RigWingman again.'].map((t) => h('li', null, t))), h('p', { cls: 'small soft' }, `Windows said: ${e.message}`), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => boot() }, 'Scan again'), h('button', { cls: 'btn quiet', onclick: () => go('https://github.com/anzalduajulian15-creator/RigScout/issues') }, 'Report this problem')))); }
}
// The window is about to sleep. Say no while something on the page would be lost, otherwise tidy up and say where to come back to.
function goRest() {
  const typed = [...document.querySelectorAll('textarea, input:not([type]), input[type=text]')].some((e) => e.value.trim() && e.value !== e.defaultValue && !e.readOnly), live9 = [...document.querySelectorAll('video, audio')].some((e) => !e.paused);
  if (!S.a || S.hello || typed || live9 || askBusy || bigOn || netRun || document.querySelector('dialog[open]')) return null;
  const at = S.page; if (['chat', 'dms'].includes(at)) call('c-close').catch(() => {}); if (at === 'friends' || at === 'homes') call('friends-watch', false).catch(() => {}); if (at === 'net') call('net-live', false).catch(() => {}); if (at === 'devices') call('gear-watch', false).catch(() => {}); if (at === 'vpn') leaveVpn(); if (at === 'kit') stopKit();
  return { page: at, log: JSON.parse(JSON.stringify(askLog)) };
}
let ticks = 0;
window.rig.on('live', async (v) => {
  const first = !S.live; S.live = v; S.err = null; S.hist.push(v); if (S.hist.length > 300) S.hist.shift(); if (!S.a) return;
  if (S.page === 'temps') { if (first) return render(); paintSensors(); $('#live').replaceChildren(...tempsLive()); const c = $('#clock'); if (c) c.textContent = clock(); }
  // Refresh the overview now and then, but not while someone is reading an opened suggestion.
  if (first || ++ticks % 5 === 0) { try { await analyze(); } catch { return; } if (S.page === 'overview' && !document.querySelector('.issue[open]') && !(document.activeElement && document.activeElement.closest('.part, .over'))) { const y = main.scrollTop; render(); main.scrollTop = y; } }
});
window.rig.on('live-error', (e) => { S.err = e; S.live = null; if (S.page === 'temps') render(); });
let gt; window.rig.on('games-changed', () => { clearTimeout(gt); gt = setTimeout(() => { if (S.page === 'games') loadGames(); else S.games = null; }, 1200); });
window.rig.on('goto', (p) => { if (S.a) show(p); });
window.rig.on('overlay', (v) => { S.overlay = v; if (S.a && ['temps', 'settings'].includes(S.page)) for (const b of document.querySelectorAll('button')) if (/overlay/.test(b.textContent)) b.replaceWith(overlayButton()); });
boot().then(() => { if (!S.demo) call('update').then((u) => { S.update = u; nav(); }).catch(() => {}); });
loadC(); loadNotes();
call('support').then((u) => { S.support = u; if (S.a) nav(); }).catch(() => {});
// Hold every moving part still unless someone is looking at this window, so games keep all of the graphics card.
const still = () => document.body.classList.toggle('still', document.hidden || !document.hasFocus() || S.set.motion === false);
for (const e of ['focus', 'blur']) window.addEventListener(e, still); document.addEventListener('visibilitychange', still);
