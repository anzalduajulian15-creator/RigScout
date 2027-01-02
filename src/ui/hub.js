'use strict';
// Live frame rate, advice for every part, one-press repairs, service status, and who RigWingman talked to.
let fpsNow = null, fpsState = null, fpsLine = [], reps = null, serv = null;

// ---- Live frame rate ----
const fpsLoad = () => call('fps-status').then((r) => { fpsState = r; if (r.now) fpsNow = r.now; paintFps(); }).catch(() => {});
function fpsBody() {
  const st = fpsState && fpsState.state, n = (v) => (v == null ? '--' : Math.round(v));
  if (!fpsState || st === 'off') return [];
  const allow = async (e) => { e.target.disabled = true; await attempt(() => call('fps-allow', true), 'Approved. Sign out of Windows and back in once.'); fpsLoad(); };
  if (st === 'locked') return [h('div', { cls: 'notice' }, h('h3', null, 'See your real frame rate in every game'), h('p', { cls: 'soft' }, 'Windows already keeps reports about each frame, and needs your approval once to share them. This adds your account to a built-in Windows group called Performance Log Users. RigWingman never touches the game itself. You can undo this in Settings.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: allow }, 'Turn on frame rate')))];
  if (st === 'signout') return [h('div', { cls: 'notice' }, h('h3', null, 'One step left for frame rate'), h('p', { cls: 'soft' }, 'Sign out of Windows and back in. After that it works by itself in every game.'))];
  if (st === 'broken') return [h('p', { cls: 'small t-warn' }, 'The frame rate tool is missing or was changed, so RigWingman will not start it. Install RigWingman again to bring it back.')];
  if (S.set.fps === false) return [];
  if (!fpsNow) return [h('p', { cls: 'soft small' }, 'Frame rate appears here and in the overlay while a game from your library is running.')];
  const w = 1000, hh = 110, top = Math.max(60, ...fpsLine) * 1.1, x = (i) => (90 - fpsLine.length + i) / 89 * w, y = (v) => hh - 4 - v / top * (hh - 12);
  const wait = fpsNow.gpuBusy == null ? '' : fpsNow.gpuBusy >= 90 ? 'Your graphics card sets the pace. Lower graphics settings for more frames.' : fpsNow.gpuBusy < 75 ? 'Your graphics card is waiting. The processor or a frame cap sets the pace.' : 'Your parts are well matched here.';
  return [h('div', { cls: 'panel fpsp', style: '--c:var(--good)' }, h('div', { cls: 'fpsn3' }, [['Frames per second', n(fpsNow.fps)], ['Average', n(fpsNow.avg)], ['Slowest 1%', n(fpsNow.low)]].map(([t, v], i) => h('div', null, h('div', { cls: i ? 'mid' : 'big' }, v), h('div', { cls: 'small soft' }, t)))),
    fpsLine.length > 2 && h('svg', { viewBox: `0 0 ${w} ${hh}`, cls: 'hist', 'aria-hidden': 'true' }, h('polyline', { points: fpsLine.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' '), fill: 'none', stroke: 'var(--good)', 'stroke-width': 3, 'stroke-linejoin': 'round' })), wait && h('p', { cls: 'small soft' }, wait))];
}
function paintFps() { const b = $('#fpsbox'); if (b) b.replaceChildren(...fpsBody()); }
const fpsBlock = () => { fpsLoad(); return h('div', { id: 'fpsbox' }, fpsBody()); };
window.rig.on('fps', (v) => { fpsNow = v; if (v) { fpsLine.push(v.fps); if (fpsLine.length > 90) fpsLine.shift(); if (fpsState) fpsState.state = 'on'; } else fpsLine = []; paintFps(); });
window.rig.on('fps-state', fpsLoad);
function fpsSetting(row, flip) {
  const box = h('div', null); call('fps-status').then((r) => { if (r.state === 'locked' && S.set.fps !== false) box.append(row('One step left', 'Windows wants your approval once before it shares frame times.', h('button', { cls: 'btn', onclick: async (e) => { e.target.disabled = true; if (await attempt(() => call('fps-allow', true), 'Approved. Sign out of Windows and back in once.')) render(); } }, 'Approve it'))); if (r.member && !S.demo) box.append(row('Permission for frame rate', 'Your account may read frame reports from Windows.', h('button', { cls: 'btn quiet', onclick: async (e) => { e.target.disabled = true; await attempt(() => call('fps-allow', false), 'Permission removed. It ends when you sign out.'); render(); } }, 'Remove it'))); }).catch(() => {});
  return [row('Show my frame rate', 'In the overlay, on Temps and in your saved sessions.', flip('fps', 'Show my frame rate')), box];
}

// ---- Every part ----
const PSU_W = [350, 450, 500, 550, 600, 650, 700, 750, 850, 1000, 1200];
function partsBlock() {
  const P = S.a.parts, own = P.list.find((x) => x.id === 'psu'), hue = { soon: 'bad', free: 'good', buy: 'warn', ask: 'cool', wait: 'cool', keep: 'edge', fixed: 'edge' };
  const save = async (w, old) => { await attempt(() => call('own-psu', w, old)); await analyze(); render(); };
  const psu = () => { const m = /^(\d+) W/.exec(own.have), w = m ? +m[1] : 0, old = /over 8/.test(own.have); return h('div', { cls: 'row', style: 'margin-top:10px' }, sel({ 'aria-label': 'Power supply watts', onchange: (e) => save(+e.target.value, old) }, [['0', 'Choose the watts'], ...PSU_W.map((x) => [String(x), `${x} W`])], String(w)), w > 0 && h('button', { cls: 'btn quiet', 'aria-pressed': String(old), onclick: () => save(w, !old) }, 'It is over 8 years old')); };
  return h('section', null, h('h2', null, 'Every part inside your PC'), h('p', { cls: 'soft', style: 'margin:4px 0 14px' }, 'What to keep, what to fix for free, and what is worth your money. Open a part to see the exact replacement that fits this PC, and what is faster.'),
    P.list.map((x) => h('details', { cls: 'issue partrow', style: `--c:var(--${hue[x.state]})`, open: spareOpen === x.id || x.state === 'soon' || (x.id === 'psu' && x.state === 'ask' && psuOpen) }, h('summary', null, h('span', { cls: 'pn' }, x.name, h('span', { cls: 'small soft' }, inUnit(tidy2(x.have)))), h('span', { cls: `tag s-${x.state}` }, x.word)),
      h('div', null, h('p', null, x.why), x.ask && psu(), x.buy.map((b) => h('div', { cls: 'up', style: `--c:var(--${hue[x.state]})` }, h('div', null, h('h3', null, b.name), h('p', { cls: 'small' }, b.note)), h('div', null, b.usd && h('div', { cls: 'small soft' }, `About ${money(b.usd)}`)), priceBox(b.name))), x.page && h('div', { cls: 'acts' }, h('button', { cls: 'btn quiet', onclick: () => show(x.page) }, { fix: 'See the steps', tune: 'Free up space', temps: 'Open Temps' }[x.page])), spareBlock(x)))),
    h('p', { cls: 'small soft', style: 'margin-top:12px' }, 'RigWingman earns nothing from these links, and no brand can pay to be recommended.'));
}
let psuOpen = false;

// ---- Repairs ----
function repsBody() {
  if (!reps) return [h('p', { cls: 'soft' }, 'Loading repairs')];
  const run = async (r) => { try { const x = await call('repair', r.id); toast(x.text); } catch (e) { toast(e.message); } };
  return reps.list.map((r) => { const on = reps.busy && reps.busy.id === r.id; return h('div', { cls: 'rep' + (on ? ' on' : '') }, h('div', { cls: 'grow' }, h('b', null, r.name), h('p', { cls: 'small soft' }, r.about), h('p', { cls: 'small' }, on ? h('span', { role: 'status' }, `Running. This takes ${r.time.toLowerCase()}. You can use other pages.`) : r.last ? h('span', { cls: r.last.good ? 't-good' : 't-warn' }, r.last.text) : h('span', { cls: 'soft' }, `${r.time}. ${r.offline ? 'Works without internet.' : 'Needs internet.'}${r.admin ? ' Windows asks you to approve it.' : ''}`))), h('button', { cls: 'btn quiet', disabled: !!reps.busy, 'aria-label': `Run: ${r.name}`, onclick: () => run(r) }, on ? 'Running' : r.last ? 'Run again' : 'Run')); });
}
const paintReps = () => { const b = $('#reps'); if (b) b.replaceChildren(...repsBody()); };
window.rig.on('repair', (r) => { reps = r; paintReps(); });
const servBody = () => (serv === 'wait' ? [h('p', { cls: 'soft' }, 'Asking each service')] : serv ? [h('div', { cls: 'checks' }, serv.map((x) => h('div', { cls: 'chk c-' + { up: 'good', part: 'warn', down: 'bad', none: 'warn' }[x.state] }, h('i', { 'aria-hidden': 'true' }), h('div', null, h('b', null, `${x.name}: ${x.text}`), h('div', { cls: 'small soft' }, (x.news && x.news.join('. ')) || (x.state === 'none' ? 'It may be down, or your internet may be.' : ''))), h('button', { cls: 'link', onclick: () => go(x.page) }, 'Open')))), h('p', { cls: 'small soft', style: 'margin-top:10px' }, 'For consoles: ', h('button', { cls: 'link', onclick: () => go('https://support.xbox.com/xbox-live-status') }, 'Xbox status'), ' or ', h('button', { cls: 'link', onclick: () => go('https://status.playstation.com/') }, 'PlayStation status'), '.')] : []);
const paintServ = () => { const b = $('#serv'); if (b) b.replaceChildren(...servBody()); };
function helpText() {
  const r = S.rig, H = S.a.health; return ['Can someone help with my PC?', `Graphics: ${short(r.gpu && r.gpu.name)}`, `Processor: ${short(r.cpu.name)}`, `Memory: ${r.ram.totalGB} GB ${r.ram.kind || ''}`.trim(), `Windows: ${r.system.os || 'unknown'}`, `RigWingman found: ${H.issues.length ? H.issues.slice(0, 4).map((i) => i.title).join('; ') : 'no problems'}`, 'What happens: '].join('\n').slice(0, 480);
}
function repairBlock() {
  call('repairs').then((r) => { reps = r; paintReps(); }).catch(() => {});
  return [h('section', null, h('h2', null, 'Repair Windows'), h('p', { cls: 'soft', style: 'margin:4px 0 14px' }, 'Tools that come with Windows, one press each. Your files and games are not touched.'), h('div', { id: 'reps' }, repsBody())),
    h('section', null, h('h2', null, 'Is it you or them?'), h('p', { cls: 'soft', style: 'margin:4px 0 14px' }, 'If a game will not connect, check that its service is up before you change anything.'), h('button', { cls: 'btn quiet', onclick: async () => { serv = 'wait'; paintServ(); serv = await attempt(() => call('services')) || null; paintServ(); } }, 'Check services'), h('div', { id: 'serv', style: 'margin-top:14px' }, servBody())),
    h('section', null, h('h2', null, 'Ask a person'), h('p', { cls: 'soft', style: 'margin:4px 0 14px' }, 'RigWingman copies your parts and what it found. Your name, files and address are left out. Paste it, add what happens, and send.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => call('copy', helpText()).then(() => { toast('Copied. Paste it in #pc-help'); show('chat'); }) }, 'Ask in RigWingman chat'), h('button', { cls: 'btn quiet', onclick: () => call('copy', helpText()).then(() => { toast('Copied. Paste it on Discord'); show('disc'); }) }, 'Ask on Discord')))];
}

// ---- Who RigWingman talked to ----
function contactBlock() {
  const box = h('div', null), load = () => call('contacts').then((l) => box.replaceChildren(l.length ? h('div', { cls: 'wide' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Address'), h('th', null, 'What for'), h('th', null, 'Last time'))), h('tbody', null, l.map((x) => h('tr', null, h('td', null, x.host), h('td', null, x.why), h('td', null, new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))))))) : h('p', { cls: 'soft' }, 'Nobody yet.'))).catch(() => {});
  return h('section', null, h('h2', null, 'Who RigWingman has talked to'), h('p', { cls: 'soft', style: 'margin-bottom:12px' }, 'Every place RigWingman has contacted since you opened it, and why. This list stays on your PC.'), h('button', { cls: 'btn quiet', onclick: (e) => { e.target.textContent = 'Refresh the list'; load(); } }, 'Show the list'), h('div', { style: 'margin-top:14px' }, box));
}

// ---- Why did it crash? ----
let crash = null;
const paintCrash = () => { const b = $('#crash'); if (b) b.replaceChildren(...crashBody().flat(9).filter(Boolean)); };
function crashBody() {
  if (crash === 'wait') return [h('p', { cls: 'soft' }, 'Reading what Windows wrote down')]; if (!crash) return [];
  const row = (t, sub, why, x, open) => h('details', { cls: 'issue warn', open }, h('summary', null, h('span', null, t, h('span', { cls: 'small soft', style: 'display:block;font-weight:400' }, sub))), h('div', null, h('p', null, h('b', null, why + '. '), x.extra), steps(x), h('div', { cls: 'acts' }, (x.actions || []).map((a, k) => doAct(a, k === 0)))));
  return [!crash.apps.length && !crash.blue.length && h('p', { cls: 't-good' }, 'No crashes in the last 30 days.'), crash.wide && h('div', { cls: 'notice' }, h('h3', null, 'Many programs crash in different places'), h('p', { cls: 'soft' }, 'That points at your PC, not at one game. Turn off every overclock, including XMP or EXPO, for one evening. If the crashes stop, that was it. If not, test your memory.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => attempt(() => call('screen', 'memory')) }, 'Run the memory test'))),
    crash.apps.map((x, i) => row(x.name, `${x.times} time${x.times > 1 ? 's' : ''}, last ${when2(x.last)}${x.module ? `. Windows blames ${x.module}` : ''}`, x.why, x, i === 0)), crash.blue.map((x) => row('Blue screen', `${when2(x.at)}. Code ${x.code || 'not saved'}`, x.why, x, false))];
}
function crashBlock() { return h('section', null, h('h2', null, 'Why did my game crash?'), h('p', { cls: 'soft', style: 'margin:4px 0 14px' }, 'Windows keeps a record of every crash. RigWingman reads it and tells you what it means. Nothing leaves your PC.'), h('button', { cls: 'btn quiet', onclick: async () => { crash = 'wait'; paintCrash(); crash = await attempt(() => call('crashes')) || null; paintCrash(); } }, 'Check for crashes'), h('div', { id: 'crash', style: 'margin-top:14px' }, crashBody())); }

// ---- How light is RigWingman? ----
function lightRow(row) { const v = h('span', { cls: 'soft' }, 'Measuring'), look = () => call('self-use').then((u) => { v.textContent = `${u.mb} MB memory, ${u.cpu}% processor`; }).catch(() => { v.textContent = ''; }); call('self-use').catch(() => {}); setTimeout(look, 2500); return row('What RigWingman uses right now', 'It pauses every animation and checks your sensors less often as soon as you switch to a game.', v); }
