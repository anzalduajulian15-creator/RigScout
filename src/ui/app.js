'use strict';
const $ = (q) => document.querySelector(q), main = $('#main');
// Build elements from data as text only, so names from Windows or the web can never run as code.
function h(tag, props, ...kids) {
  const svg = /^(svg|g|rect|circle|path|text|line|polyline)$/.test(tag), e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
const S = { page: 'overview', res: null, budget: 700, rig: null, live: null, err: null, a: null, hist: [], part: null, session: null, result: null, games: null, filter: 'all', q: '', open: null, prices: {}, demo: false, set: { unit: 'C', theme: 'board' }, watch: [], overlay: false, version: '', update: null };
const call = (...a) => window.rig.call(...a);
const go = (u) => call('open', u).catch((e) => toast(e.message));
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200); }
const PAGES = [['overview', 'Overview'], ['temps', 'Temps'], ['games', 'Games'], ['upgrades', 'Upgrades'], ['planner', 'Planner'], ['deals', 'Deals'], ['tune', 'Tune-up'], ['speed', 'Speed test'], ['parts', 'My parts'], ['settings', 'Settings']];
const level = (kind, v) => { const l = { cpu: [80, 92], gpu: [80, 88], disk: [65, 78] }[kind]; return v == null ? null : v >= l[1] ? 'bad' : v >= l[0] ? 'warn' : 'good'; };
const WORD = { good: 'Good', warn: 'Warm', bad: 'Too hot' };
const deg = (v) => (v == null ? 'No reading' : S.set.unit === 'F' ? Math.round(v * 1.8 + 32) + '°F' : Math.round(v) + '°C'), inUnit = (t) => t.replace(/(\d+)°C/g, (_, n) => deg(+n)), pct = (v) => (v == null ? 'No reading' : Math.round(v) + '%');
const used = (v) => (v == null ? 'No reading' : pct(v) + ' used'), money = (n) => '$' + Number(n).toLocaleString('en-US');
const short = (n) => String(n || 'Unknown').replace(/\((R|TM|C)\)|[®™]/gi, '').replace(/^NVIDIA |^AMD |^Intel |\d+th Gen Intel |\s+\d+-Core Processor|\s+CPU.*$| w\/.*$| with Radeon.*$/g, '').replace(/\s+/g, ' ').trim();

function nav() {
  $('#nav').replaceChildren(h('div', { cls: 'brand' }, 'RigScout'), ...PAGES.map(([id, n]) => h('button', { 'aria-current': S.page === id ? 'page' : null, onclick: () => show(id) }, n)),
    h('div', { cls: 'foot small soft' }, S.update ? h('button', { cls: 'link small', onclick: () => go(S.update.url) }, `Version ${S.update.version} is ready`) : S.demo ? 'Showing a sample PC' : ''));
}
function show(id) { S.page = id; nav(); render(); main.scrollTop = 0; main.focus(); }
const resPick = () => h('div', { cls: 'row' }, h('span', { cls: 'soft', id: 'reslab' }, 'I play at'), h('div', { cls: 'seg', role: 'group', 'aria-labelledby': 'reslab' }, ['1080p', '1440p', '4K'].map((r) => h('button', { 'aria-pressed': String(S.res === r), onclick: async () => { S.res = r; S.games = null; await analyze(); render(); } }, r))));
const head = (t, p, right) => h('div', { cls: 'head' }, h('div', null, h('h1', null, t), p && h('p', { cls: 'soft' }, p)), right);
async function analyze() { S.a = await call('analyze', S.res, S.budget); S.res = S.a.res; }

// ---- Overview ----
const ABOUT = {
  cpu: ['Processor', 'The brain. It runs game logic, physics and enemies, and hands the graphics card its instructions.'],
  gpu: ['Graphics card', 'Draws every frame you see. For most games this part decides your frame rate and how good the game looks.'],
  ram: ['Memory', 'Short-term workspace for whatever is running. Too little causes stutter. It empties when you shut down.'],
  disk: ['Storage', 'Where Windows and your games live. A faster drive means shorter loading screens, not more frames.'],
  board: ['Motherboard', 'Connects everything. It decides which processors and memory will fit, so check it before you upgrade.'],
};
function partState(p) {
  const { rig: r, live: L } = S, v = L || {}, iss = S.a.health.issues.filter((i) => i.part === p || (p === 'gpu' && i.part === 'screen'));
  const worst = iss.some((i) => i.level === 'bad') ? 'bad' : iss.some((i) => i.level === 'warn') ? 'warn' : null;
  const t = p === 'cpu' ? level('cpu', v.cpuTemp) : p === 'gpu' ? level('gpu', v.gpuTemp) : null;
  const led = worst === 'bad' || t === 'bad' ? 'bad' : worst || t === 'warn' ? 'warn' : 'good';
  const text = {
    cpu: [short(r.cpu.name), v.cpuTemp != null ? deg(v.cpuTemp) : used(v.cpuLoad)], gpu: [short(r.gpu && r.gpu.name), v.gpuTemp != null ? deg(v.gpuTemp) : used(v.gpuLoad)],
    ram: [`${r.ram.totalGB || '?'} GB ${r.ram.kind || ''}`, pct(v.ramLoad)], disk: [r.bootDisk ? short(r.bootDisk.name) : `${r.disks.length} drives`, (() => { const c = r.volumes.find((x) => x.system); return c ? `${c.freeGB} GB free` : ''; })()],
    board: [r.board.model || 'Motherboard', ''],
  }[p];
  if (!L && p !== 'disk' && p !== 'board') text[1] = 'Reading';
  return { led, name: text[0], val: text[1], iss };
}
const fit = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
function rigMap() {
  const lim = S.a.balance.limiter;
  const part = (p, x, y, w, hgt, n, extra) => {
    const s = partState(p);
    return h('g', { cls: 'part', role: 'button', tabindex: 0, 'aria-pressed': String(S.part === p), 'aria-label': `${ABOUT[p][0]}: ${s.name}. ${s.val}`, onclick: () => pickPart(p), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickPart(p, true); } } },
      h('rect', { x, y, width: w, height: hgt, rx: 5, cls: lim === p ? 'limit' : null }), extra, h('circle', { cx: x + w - 18, cy: y + 19, r: 6, cls: 'led-' + s.led }),
      h('text', { x: x + 16, y: y + 24, cls: 'sub' }, ABOUT[p][0]), h('text', { x: x + 16, y: y + 48, 'font-size': 16, 'font-weight': 600 }, fit(s.name, n)), s.val && h('text', { x: x + 16, y: y + 78, cls: 'val' }, s.val));
  };
  const fan = (cx) => h('g', { 'aria-hidden': 'true', opacity: .5 }, h('circle', { cx, cy: 372, r: 38, fill: 'none', stroke: 'var(--line)', 'stroke-width': 2 }), h('circle', { cx, cy: 372, r: 9, fill: 'var(--line)' }), [0, 60, 120, 180, 240, 300].map((a) => h('path', { d: `M${cx} 372 q 14 -16 6 -34`, fill: 'none', stroke: 'var(--line)', 'stroke-width': 3, transform: `rotate(${a} ${cx} 372)` })));
  return h('svg', { viewBox: '0 0 720 540', cls: 'map', role: 'group', 'aria-label': 'Map of your PC. Select a part to learn about it.' },
    h('rect', { x: 1, y: 1, width: 718, height: 538, rx: 8, fill: 'var(--deep)', stroke: 'var(--edge)' }),
    ['M370 110 H440', 'M370 126 H440', 'M210 180 V300', 'M226 180 V300', 'M242 180 V300', 'M130 440 V462', 'M146 440 V462', 'M560 210 V462', 'M576 210 V462'].map((d) => h('path', { d, cls: 'trace' })),
    part('cpu', 70, 60, 300, 120, 30, h('rect', { x: 78, y: 68, width: 284, height: 104, rx: 3, fill: 'none', stroke: 'var(--edge)', 'stroke-dasharray': '3 5' })),
    part('ram', 440, 40, 240, 170, 22, h('g', { 'aria-hidden': 'true' }, Array.from({ length: Math.min(S.rig.ram.slots || 4, 4) }, (_, i) => h('rect', { x: 456 + i * 54, y: 136, width: 44, height: 56, rx: 2, fill: i < S.rig.ram.sticks.length ? 'var(--copper)' : 'none', opacity: i < S.rig.ram.sticks.length ? .75 : 1, stroke: 'var(--line)' })))),
    part('gpu', 40, 300, 500, 140, 30, [fan(345), fan(445)]),
    part('disk', 40, 462, 300, 0 + 66, 0, null), part('board', 360, 462, 320, 66, 0, null));
}
// Storage and motherboard are shallow, so their text is laid out on one short row.
function slimMap(svg) {
  for (const [i, p] of [[3, 'disk'], [4, 'board']]) {
    const g = svg.querySelectorAll('.part')[i], s = partState(p), t = g.querySelectorAll('text'); t[1].textContent = fit(s.name, p === 'disk' ? 21 : 34);
    if (t[2]) { t[2].setAttribute('y', 510); t[2].setAttribute('x', 322); t[2].setAttribute('text-anchor', 'end'); t[2].setAttribute('class', 'sub'); }
  }
  return svg;
}
function pickPart(p, keep) { S.part = p; render(); if (keep) document.querySelector('.part[aria-pressed=true]').focus(); }
function issue(i) { return h('details', { cls: 'issue' }, h('summary', null, h('span', { cls: 'dot ' + i.level, role: 'img', 'aria-label': { bad: 'Urgent', warn: 'Worth fixing', info: 'Tip' }[i.level] }), inUnit(i.title), i.cost && h('span', { cls: 'tag free' }, i.cost)), h('div', null, h('p', { cls: 'soft' }, i.why), h('p', null, i.fix))); }
function overview() {
  const { health: H, balance: B } = S.a, p = S.part;
  const ex = p ? [h('h3', null, partState(p).name), h('p', null, ABOUT[p][1]), partState(p).iss.length ? h('p', { cls: 'soft' }, partState(p).iss.map((i) => inUnit(i.title)).join('. ') + '.') : null]
    : B.limiter ? [h('h3', null, B.title), h('p', null, B.text), h('p', { cls: 'small soft', style: 'margin-top:6px' }, 'The outlined part is your current limit. Select any part to learn what it does.')] : [h('h3', null, B.title), h('p', null, B.text)];
  const urgent = H.issues.filter((i) => i.level === 'bad').length;
  return [head(H.verdict, H.issues.length ? `${urgent ? `${urgent} urgent. ` : ''}${H.issues.filter((i) => i.cost === 'Free').length} of ${H.issues.length} suggestions cost nothing.` : 'No problems found on this PC.', h('div', { cls: 'row' }, resPick(), h('button', { cls: 'btn quiet', onclick: boot }, 'Scan again'))),
    h('div', { cls: 'over' }, h('div', null, slimMap(rigMap()), h('div', { cls: 'explain' }, ex, p && h('button', { cls: 'link small', onclick: () => { S.part = null; render(); } }, 'Show what is limiting my games'))),
      h('div', null, h('h2', null, 'What to fix'), h('div', { style: 'margin-top:10px' }, H.issues.length ? H.issues.map(issue) : h('p', { cls: 'soft' }, 'Nothing right now. Check Upgrades if you want more speed.')))),
    B.known && h('section', null, h('h2', null, `Bottleneck at ${S.res}`), h('p', { cls: 'soft', style: 'margin-bottom:6px' }, 'Frames per second each part could manage alone in a demanding game. The shorter bar is what you feel.'),
      [['Graphics card can draw', B.gpuFps], ['Processor can feed', B.cpuFps]].map(([n, f]) => h('div', { cls: 'stat', style: 'max-width:680px' }, h('div', null, h('span', null, n), h('span', null, `about ${f} fps`)), h('div', { cls: 'bar' }, h('i', { style: `width:${Math.min(100, f / Math.max(B.gpuFps, B.cpuFps) * 100)}%` })))),
      h('p', { cls: 'small soft', style: 'margin-top:12px' }, 'This is an estimate from benchmark averages. For a measured answer, use "Check while I play" on the Temps page.'))];
}

// ---- Temps ----
function spark(key, max, col) {
  const pts = S.hist.slice(-90), n = 90, w = 400, hh = 74;
  const xy = pts.map((p, i) => (p[key] == null ? null : `${((n - pts.length + i) / (n - 1) * w).toFixed(1)},${(hh - 4 - Math.min(p[key], max) / max * (hh - 10)).toFixed(1)}`)).filter(Boolean);
  return h('svg', { viewBox: `0 0 ${w} ${hh}`, preserveAspectRatio: 'none', cls: 'chart', 'aria-hidden': 'true' }, [0.25, 0.5, 0.75].map((f) => h('line', { x1: 0, x2: w, y1: hh * f, y2: hh * f, stroke: 'var(--lift)' })), h('polyline', { points: xy.join(' '), fill: 'none', stroke: col, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
}
const stat = (n, v, t) => h('div', { cls: 'stat' }, h('div', null, h('span', null, n), h('span', null, t || pct(v))), h('div', { cls: 'bar' }, h('i', { style: `width:${Math.min(100, v || 0)}%` })));
function tempsLive() {
  const L = S.live;
  if (!L) return [h('div', { cls: 'notice' }, h('h3', null, S.err ? 'Live sensors are not available' : 'Starting the sensors'), h('p', { cls: 'soft' }, S.err ? `Windows said: ${S.err}` : 'The first reading takes a few seconds.'))];
  const g = (name, part, t, kind, key, rows) => h('div', { cls: 'panel' }, h('div', { cls: 'gauge-top' }, h('div', null, h('h2', null, name), h('div', { cls: 'soft small' }, part)), h('div', { cls: 'num' }, h('div', { cls: `big t-${level(kind, t) || ''}` }, t == null ? '--' : deg(t)), h('div', { cls: 'small soft' }, t == null ? 'No reading' : WORD[level(kind, t)]))), spark(key, 100, 'var(--copper)'), h('div', { cls: 'small soft' }, 'Last 3 minutes'), rows);
  return [h('div', { cls: 'gauges' },
    g('Processor', short(S.rig.cpu.name), L.cpuTemp, 'cpu', 'cpuTemp', [stat('Load', L.cpuLoad), stat('Busiest core', L.cpuMaxCore), L.cpuPower && h('div', { cls: 'stat' }, h('div', null, h('span', null, 'Power'), h('span', null, Math.round(L.cpuPower) + ' W')))]),
    g('Graphics card', short(L.gpuName || (S.rig.gpu || {}).name), L.gpuTemp, 'gpu', 'gpuTemp', [stat('Load', L.gpuLoad), stat('Graphics memory', L.vramLoad, L.vramTotal ? `${(L.vramUsed / 1024).toFixed(1)} of ${(L.vramTotal / 1024).toFixed(0)} GB` : null), L.gpuPower && h('div', { cls: 'stat' }, h('div', null, h('span', null, 'Power'), h('span', null, Math.round(L.gpuPower) + ' W')))]),
    h('div', { cls: 'panel' }, h('h2', null, 'Memory and drives'), stat('Memory in use', L.ramLoad), L.drives.map((d) => h('div', { cls: 'stat' }, h('div', null, h('span', null, short(d.name)), h('span', { cls: `t-${level('disk', d.temp) || ''}` }, deg(d.temp)))))),
    h('div', { cls: 'panel' }, h('h2', null, 'Fans'), L.fans.length ? L.fans.map((f) => h('div', { cls: 'stat' }, h('div', null, h('span', null, f.name), h('span', null, `${f.rpm.toLocaleString()} rpm`)))) : h('p', { cls: 'soft', style: 'margin-top:8px' }, 'No fan speeds reported. Some boards and laptops keep them private.')))];
}
function recorder() {
  const r = S.result;
  return h('section', null, h('h2', null, 'Check while I play'), S.session ? h('div', { cls: 'row' }, h('p', null, 'Recording. Play for a few minutes, then come back here. ', h('b', { id: 'clock' }, clock())), h('button', { cls: 'btn', onclick: stop }, 'Stop and show result'))
    : [h('p', { cls: 'soft' }, 'Start this, play your game for five minutes, then stop. RigScout measures which part ran out of power.'), h('button', { cls: 'btn', style: 'margin-top:12px', disabled: !S.live, onclick: async () => { try { await call('session', true); S.session = Date.now(); S.result = null; render(); } catch (e) { toast(e.message); } } }, 'Start recording')],
    r && h('div', { cls: 'notice', style: 'margin-top:18px', role: 'status' }, h('h3', null, r.title), h('p', null, r.text), (r.side || []).map((x) => h('p', { cls: 't-warn' }, inUnit(x))), r.stats && h('p', { cls: 'small soft', style: 'margin-top:8px' }, `Average load: graphics card ${pct(r.stats.gpuLoad)}, processor ${pct(r.stats.cpuLoad)}. Highest temperature: graphics card ${deg(r.stats.gpuTemp)}, processor ${deg(r.stats.cpuTemp)}.`)));
}
const clock = () => { const s = Math.floor((Date.now() - S.session) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
async function stop() { try { S.result = await call('session', false); } catch (e) { toast(e.message); } S.session = null; render(); }
function cpuHelp() {
  const L = S.live; if (!L || L.cpuTemp != null || S.demo) return null;
  if (L.driver === false) return h('div', { cls: 'notice' }, h('h3', null, 'Processor temperature needs one free add-on'), h('p', { cls: 'soft' }, 'Windows does not share this reading by itself. PawnIO is the signed driver that monitoring tools use to get it. Install it, then restart RigScout as administrator.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => go('https://pawnio.eu/') }, 'Open the PawnIO website')));
  if (!S.rig.admin) return h('div', { cls: 'notice' }, h('h3', null, 'Processor temperature needs administrator access'), h('p', { cls: 'soft' }, 'Windows will ask you to approve this. RigScout only reads sensors.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => call('restart-admin').catch((e) => toast(e.message)) }, 'Restart as administrator')));
  return h('div', { cls: 'notice' }, h('h3', null, 'This processor is not reporting its temperature'), h('p', { cls: 'soft' }, 'The sensor library may not support this model yet. Your BIOS screen shows the reading.'));
}
const temps = () => [head('Temps', inUnit('Under 80°C while gaming is comfortable for a processor or graphics card.'), overlayButton()), h('div', { id: 'help' }, cpuHelp()), h('div', { id: 'live' }, tempsLive()), recorder(), historyBlock(), sensorsBlock()];

// ---- Games ----
const LV = [['max', 'Maximum', 'var(--good)'], ['high', 'High', 'var(--good2)'], ['med', 'Medium', 'var(--mid)'], ['low', 'Low', 'var(--warn)'], ['no', 'Below minimum', 'var(--bad)']];
async function loadGames() { try { S.games = await call('games', S.res); } catch (e) { S.games = []; toast(e.message); } if (S.page === 'games') paintGames(); }
function gameRow(g) {
  const key = (g.appid || '') + g.name, open = S.open === key, v = g.verdict, a = g.asks || {};
  const req = (x) => [x && x.cpu, x && x.gpu].filter(Boolean).join(', ') || 'Not listed';
  return [h('tr', { cls: open ? 'open' : null }, h('td', null, h('button', { cls: 'link', 'aria-expanded': String(open), onclick: () => { S.open = open ? null : key; paintGames(); } }, g.name), g.installed && [' ', h('span', { cls: 'tag' }, 'Installed')], g.own && [' ', h('span', { cls: 'tag' }, 'Added by you')], v.notes.length ? h('div', { cls: 'small soft' }, v.notes[0]) : null), h('td', null, h('span', { cls: 'v v-' + v.level }, v.label)), h('td', { cls: 'num' }, v.fps ? `~${v.fps}` : ''), h('td', { cls: 'num' }, g.price || '', g.off > 0 && h('div', { cls: 'small t-good' }, `${g.off}% off`))),
    open && h('tr', { cls: 'more' }, h('td', { colspan: 4 }, h('div', { cls: 'reqs' }, h('span', null, 'Minimum'), h('span', null, req(a.min)), h('span', null, 'Recommended'), h('span', null, req(a.rec)), h('span', null, 'Memory'), h('span', null, `${g.ram[0] || '?'} GB minimum, ${g.ram[1] || '?'} GB recommended`), h('span', null, 'Space needed'), h('span', null, g.gb ? `${g.gb} GB` : 'Not listed'), v.limiter && [h('span', null, 'Your limit'), h('span', null, `Your ${v.limiter}`)], v.notes.slice(1).map((n) => [h('span', null, 'Note'), h('span', null, n)]), h('span', null, 'Source'), h('span', null, g.live ? 'Current Steam store page' : 'Built-in list')), g.appid && h('button', { cls: 'link small', onclick: () => go(`https://store.steampowered.com/app/${g.appid}`) }, 'Open on Steam'), g.own && h('button', { cls: 'link small', style: 'margin-left:16px', onclick: async () => { await attempt(() => call('remove-game', g.name, g.appid), `${g.name} removed`); S.games = null; loadGames(); } }, 'Remove from my list')))];
}
function paintGames() {
  const box = $('#glist'); if (!box) return;
  if (!S.games) { box.replaceChildren(h('p', { cls: 'soft' }, 'Checking games')); return; }
  const c = Object.fromEntries(LV.map(([k]) => [k, S.games.filter((g) => g.verdict.level === k).length])), ok = c.max + c.high + c.med + c.low;
  const list = S.games.filter((g) => (S.filter === 'mine' ? g.installed : true) && g.name.toLowerCase().includes(S.q.toLowerCase()));
  const order = { max: 0, high: 1, med: 2, low: 3, no: 4, unknown: 5 };
  list.sort((a, b) => (order[a.verdict.level] - order[b.verdict.level]) || a.name.localeCompare(b.name));
  box.replaceChildren(S.games.length && S.games.every((g) => g.verdict.level === 'unknown') ? h('div', { cls: 'notice' }, h('h3', null, 'RigScout does not recognise your graphics card or processor'), h('p', { cls: 'soft' }, 'Pick the closest match in Settings and every game gets an answer.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => show('settings') }, 'Open Settings'))) : h('h2', null, `Your PC can run ${ok} of these ${S.games.length} games at ${S.res}`), h('div', { cls: 'spread', 'aria-hidden': 'true' }, LV.map(([k, , col]) => c[k] > 0 && h('div', { style: `flex:${c[k]};background:${col}` }))), h('div', { cls: 'key' }, LV.map(([k, n, col]) => h('span', null, h('i', { cls: 'dot', style: `background:${col}` }), `${n}: ${c[k]}`))),
    list.length ? h('table', { style: 'margin-top:18px' }, h('thead', null, h('tr', null, h('th', null, 'Game'), h('th', null, 'Settings to use'), h('th', { cls: 'num' }, 'Fps at high settings'), h('th', { cls: 'num' }, 'Steam price'))), h('tbody', null, list.map(gameRow))) : h('p', { cls: 'soft', style: 'margin-top:18px' }, S.filter === 'mine' ? 'No installed Steam games match.' : 'Not in this list. Press Search Steam to check any game.'),
    h('p', { cls: 'small soft', style: 'margin-top:16px' }, 'Frame rates are estimates. They compare your parts with the recommended specs, which usually aim for 60 fps at 1080p. Real results vary by scene and settings.'));
}
async function searchSteam() {
  if (!S.q.trim()) return toast('Type a game name first');
  const box = $('#gsearch'); box.replaceChildren(h('p', { cls: 'soft' }, 'Searching Steam'));
  try {
    const r = await call('game-search', S.q);
    box.replaceChildren(r.length ? h('div', { cls: 'notice' }, h('h3', null, 'Which one?'), h('div', { cls: 'row' }, r.map((g) => h('button', { cls: 'btn quiet', onclick: async () => {
      try { const x = await call('game-check', g.id, S.res); S.games = [x, ...(S.games || []).filter((y) => y.appid !== x.appid)]; S.open = x.appid + x.name; S.q = x.name; S.filter = 'all'; render(); } catch (e) { toast(e.message); }
    } }, g.name)))) : h('p', { cls: 'soft' }, 'Steam has no game by that name.'));
  } catch { box.replaceChildren(h('p', { cls: 't-warn' }, 'Steam could not be reached. Check your internet connection and try again.')); }
}
function games() {
  setTimeout(() => (S.games ? paintGames() : loadGames()));
  return [head('Games', null, resPick()), h('form', { cls: 'row', style: 'margin-bottom:16px', onsubmit: (e) => { e.preventDefault(); searchSteam(); } }, h('input', { type: 'search', 'aria-label': 'Game name', placeholder: 'Find a game', value: S.q, style: 'flex:1;max-width:380px', oninput: (e) => { S.q = e.target.value; paintGames(); } }), h('button', { cls: 'btn' }, 'Search Steam'), h('div', { cls: 'seg', role: 'group', 'aria-label': 'Show' }, [['all', 'All'], ['mine', 'Installed']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(S.filter === k), onclick: () => { S.filter = k; render(); } }, n)))), h('div', { id: 'gsearch' }), h('div', { id: 'glist' }, h('p', { cls: 'soft' }, 'Checking games')), addGame()];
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
function upgradesPage() {
  const u = S.a.upgrades, freeFix = S.a.health.issues.filter((i) => i.cost === 'Free' && ['ram', 'gpu', 'screen'].includes(i.part));
  let t; const set = (v) => { S.budget = v; clearTimeout(t); t = setTimeout(async () => { await analyze(); render(); }, 250); };
  return [head('Upgrades', 'Parts that would make a real difference on this PC, best value first.', resPick()),
    h('div', { cls: 'row', style: 'margin-bottom:8px' }, h('label', { for: 'bud' }, 'Most I would spend on one part'), h('input', { id: 'bud', type: 'range', min: 150, max: 2000, step: 50, value: S.budget || 2000, style: 'width:240px;accent-color:var(--copper)', oninput: (e) => { $('#budv').textContent = money(e.target.value); }, onchange: (e) => set(+e.target.value) }), h('b', { id: 'budv' }, money(S.budget || 2000))),
    freeFix.length ? h('section', null, h('h2', null, 'Try these free fixes first'), freeFix.map(issue)) : null,
    u.groups.map((g) => h('section', null, h('div', { cls: 'row' }, h('h2', null, g.title), g.first && h('span', { cls: 'tag free' }, 'Start here')), h('p', { cls: 'soft', style: 'margin:4px 0 12px' }, g.why),
      g.items.map((i) => h('div', { cls: 'up' }, h('div', null, h('h3', null, i.name), h('div', { cls: 'soft' }, i.tag), h('p', { cls: 'small', style: 'margin-top:4px' }, i.detail), h('div', { cls: 'stores small' }, h('button', { cls: 'link', onclick: () => watchPart(i.name, Math.round((i.usd || S.budget || 300) * 0.9)) }, `Watch for a sale under ${money(Math.round((i.usd || S.budget || 300) * 0.9))}`)), i.wasted && h('p', { cls: 'small t-warn' }, 'Your current processor cannot keep this card fully busy.')),
        h('div', null, i.gain != null && [h('div', { cls: 'gain' }, `+${i.gain}%`), h('div', { cls: 'small soft' }, `about ${i.fps} fps in demanding games`)], i.usd && h('div', { cls: 'small soft' }, `Typical price ${money(i.usd)}`)), priceBox(i.name))))),
    u.note && h('div', { cls: 'notice', style: 'margin-top:28px' }, h('p', null, u.note)),
    h('p', { cls: 'small soft', style: 'margin-top:24px' }, `Typical prices are from ${u.priceDate} and move often, so check today\u2019s price before buying. RigScout cannot see your power supply or case size. Read the label on the power supply and measure the space for a new card.`)];
}

// ---- Deals ----
let dealKind = 'All';
function dealsPage(force) {
  const box = h('div', null, h('p', { cls: 'soft' }, 'Loading today\u2019s deals'));
  const paint = (f) => {
    const kinds = ['All', ...new Set(f.items.map((d) => d.kind))]; if (!kinds.includes(dealKind)) dealKind = 'All'; const list = f.items.filter((d) => dealKind === 'All' || d.kind === dealKind);
    const ago = (t) => { const x = (Date.now() - t) / 36e5; return x < 1 ? 'Just now' : x < 24 ? `${Math.floor(x)} h ago` : `${Math.floor(x / 24)} d ago`; };
    box.replaceChildren(f.failed.length ? h('p', { cls: 't-warn', style: 'margin-bottom:12px' }, `Could not reach ${f.failed.join(' and ')}. Check your connection, then refresh.`) : '', h('div', { cls: 'row', style: 'margin-bottom:14px' }, kinds.map((k) => h('button', { cls: 'btn quiet', 'aria-pressed': String(dealKind === k), style: dealKind === k ? 'border-color:var(--copper)' : '', onclick: () => { dealKind = k; paint(f); } }, k))),
      ...(list.length ? list.map((d) => h('div', { cls: 'deal' }, h('span', { cls: 'price' }, d.price || 'See deal'), h('div', null, h('button', { cls: 'link', onclick: () => go(d.link) }, d.title), h('div', { cls: 'small soft' }, `${d.kind}, from ${d.source}`)), h('span', { cls: 'small soft' }, ago(d.date)))) : [h('p', { cls: 'soft' }, 'No PC part deals posted in the last two weeks.')]));
  };
  call('deals', !!force).then(paint).catch((e) => box.replaceChildren(h('p', { cls: 't-warn' }, e.message)));
  return [head('Deals', 'PC part sales posted by Tom\u2019s Hardware and Slickdeals in the last two weeks. Prices can end without notice.', h('button', { cls: 'btn quiet', onclick: () => main.replaceChildren(...dealsPage(true).flat(9).filter(Boolean)) }, 'Refresh')), box, watchBlock(),
    h('section', null, h('h2', null, 'Live store prices'), h('p', { cls: 'soft' }, S.hasKey ? 'Best Buy prices are on. They show beside each suggestion on the Upgrades page.' : 'Add a free Best Buy developer key to see current Best Buy prices and stock beside each upgrade.'),
      h('form', { cls: 'row', style: 'margin-top:12px', onsubmit: async (e) => { e.preventDefault(); const v = e.target.k.value; try { S.hasKey = await call('save-key', v); S.prices = {}; toast(S.hasKey ? 'Key saved on this PC' : 'Key removed'); render(); } catch (x) { toast(x.message); } } }, h('input', { type: 'password', name: 'k', 'aria-label': 'Best Buy key', placeholder: S.hasKey ? 'Leave empty to remove the key' : 'Paste your key', style: 'width:300px' }), h('button', { cls: 'btn quiet' }, S.hasKey ? 'Update key' : 'Save key'), !S.hasKey && h('button', { type: 'button', cls: 'link', onclick: () => go('https://developer.bestbuy.com/') }, 'Get a free key')))];
}

// ---- Parts ----
function specs() {
  const r = S.rig;
  return [['Processor', [['Name', r.cpu.name], ['Cores', r.cpu.cores && `${r.cpu.cores} cores, ${r.cpu.threads} threads`], ['Gaming score', r.cpu.match && `${Math.round(r.cpu.match.score)} of 100${r.cpu.match.est ? ' (estimate)' : ''}`]]],
    ...r.gpus.map((g) => ['Graphics', [['Name', g.name], ['Memory', g.vramGB && `${g.vramGB} GB`], ['Driver', g.driver && `${g.driver}, ${g.driverDate || 'no date'}`], ['Display', g.width && `${g.width} x ${g.height} at ${g.hz} Hz`]]]),
    ['Memory', [['Total', `${r.ram.totalGB} GB ${r.ram.kind || ''}`], ...r.ram.sticks.map((s) => [s.slot || 'Stick', `${s.gb} GB ${s.maker || ''} ${s.part || ''}, ${s.running || '?'} MT/s`]), ['Free slots', r.ram.slots ? String(Math.max(0, r.ram.slots - r.ram.sticks.length)) : null]]],
    ['Motherboard', [['Maker', r.board.maker], ['Model', r.board.model], ['BIOS', r.board.bios && `${r.board.bios}, ${r.board.biosDate || 'no date'}`]]],
    ['Drives', [...r.disks.map((d) => [d.media && d.media !== 'Unspecified' ? d.media : 'Drive', `${d.name}, ${d.sizeGB} GB, ${String(d.health).toLowerCase()}`]), ...r.volumes.map((v) => [v.id, `${v.freeGB} GB free of ${v.sizeGB} GB`])]],
    ['Windows', [['Version', r.system.os && `${r.system.os} (${r.system.build})`], ['PC', [r.system.maker, r.system.model].filter(Boolean).join(' ')], ['Running for', r.system.uptimeHours && `${Math.round(r.system.uptimeHours)} hours`]]]].map(([t, l]) => [t, l.filter((x) => x[1])]);
}
const parts = () => [head('My parts', null, h('div', { cls: 'row' }, h('button', { cls: 'btn quiet', onclick: () => attempt(() => call('save-report', S.res)).then((ok) => ok && toast('Report saved')) }, 'Save full report'), h('button', { cls: 'btn', onclick: () => call('copy', specs().map(([t, l]) => t + '\n' + l.map((x) => `  ${x[0]}: ${x[1]}`).join('\n')).join('\n')).then(() => toast('Parts list copied')) }, 'Copy parts list'))),
  h('div', { cls: 'specs' }, specs().map(([t, l]) => h('div', { cls: 'panel' }, h('h2', null, t), h('dl', null, l.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))))), S.rig.errors && S.rig.errors.length ? h('p', { cls: 'small soft', style: 'margin-top:18px' }, `Windows did not answer everything: ${S.rig.errors.join('; ')}`) : null];

function render() { if (!S.a) return; main.replaceChildren(...[({ overview, temps, games, upgrades: upgradesPage, deals: dealsPage, parts, planner: plannerPage, tune: tunePage, speed: speedPage, settings: settingsPage })[S.page]()].flat(9).filter(Boolean)); }
async function boot(page) {
  if (typeof page === 'string') S.page = page;
  nav(); main.replaceChildren(h('div', { cls: 'center', role: 'status' }, h('h1', null, 'Looking inside your PC'), h('p', { cls: 'soft' }, 'This takes about ten seconds. Nothing on your PC is changed.')));
  try { const r = await call('scan'); Object.assign(S, { rig: r.rig, live: r.live || S.live, err: r.sensorError, demo: r.demo, hasKey: r.hasKey, budget: r.budget, set: r.settings, watch: r.watch, overlay: r.overlay, version: r.version, res: S.res || r.rig.nativeRes, games: null }); applyLook(); await analyze(); nav(); render(); } catch (e) { main.replaceChildren(h('div', { cls: 'center' }, h('h1', null, 'The scan did not finish'), h('p', null, e.message), h('div', null, h('button', { cls: 'btn', onclick: boot }, 'Scan again')))); }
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
