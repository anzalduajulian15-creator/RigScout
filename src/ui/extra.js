'use strict';
// Pages added in version 2. Shared helpers (h, S, call, toast, head, render) live in app.js.
const sel = (props, opts, now) => h('select', props, opts.map(([v, n]) => h('option', { value: v, selected: v === now }, n)));
const every = {}; // values each page keeps while the app is open
let partsList = null;
const loadParts = async () => (partsList ||= await call('parts-list'));
const attempt = async (fn, done) => { try { const r = await fn(); if (done) toast(done); return r; } catch (e) { toast(e.message); return undefined; } };

// ---- Planner ----
const want = { gpu: '', cpu: '', ram: 0 };
function saveBuild() {
  if (!cs || cs.state !== 'in') { toast('Join or sign in first'); return show('chat'); }
  const r = S.rig, name = h('input', { type: 'text', maxlength: 40, value: want.gpu || want.cpu || +want.ram ? 'My next PC' : 'My PC' }), gpu = want.gpu ? (document.querySelector('#pg option:checked') || {}).textContent : short((r.gpu || {}).name), disk = (r.disks || [])[0];
  const parts = { gpu, cpu: want.cpu || short(r.cpu.name), ram: `${+want.ram || r.ram.totalGB} GB ${r.ram.kind || ''}`.trim(), board: [r.board.maker, r.board.model].filter(Boolean).join(' '), disk: disk ? disk.name : '' };
  const d = dialogOf('Save this PC', field('Name', name), h('p', { cls: 'soft', style: 'margin-top:12px' }, Object.values(parts).filter(Boolean).join(', ')), h('div', { cls: 'row', style: 'margin-top:16px' }, h('button', { cls: 'btn', onclick: async () => { if (await attempt(() => call('c-build-save', name.value, parts), 'Saved. See it on rigwingman.com under My PCs')) d.close(); } }, 'Save'), h('button', { cls: 'btn quiet', onclick: () => d.close() }, 'Cancel')));
  return d;
}
// Names of startup entries are written for computers. This turns them into the names people know.
const startName = (n) => { const t = String(n).replace(/\.lnk$/i, ''), k = [[/^MicrosoftEdgeAutoLaunch/i, 'Microsoft Edge'], [/^GoogleChromeAutoLaunch/i, 'Google Chrome'], [/^BraveAutoLaunch/i, 'Brave'], [/^OperaAutoLaunch|^Opera (GX )?Browser Assistant/i, 'Opera'], [/^com\.squirrel\.(\w+)\./i, null], [/^SecurityHealth/i, 'Windows Security'], [/^RtkAud/i, 'Realtek sound'], [/^electron\.app\.(.+)$/i, null]].find(([r]) => r.test(t)); return k ? k[1] || k[0].exec(t)[1] : t.replace(/[_-][0-9A-F]{16,}$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2'); };
function plannerPage() {
  const box = h('div', { id: 'planbox' }), form = h('div', { cls: 'fields' });
  const run = async () => {
    if (!want.gpu && !want.cpu && !+want.ram) { 
      const try9 = S.a.upgrades.groups.flatMap((g) => g.items.slice(0, 2).map((i) => ({ kind: g.part, ...i }))).filter((i) => i.gain > 0).slice(0, 3), l9 = await loadParts().catch(() => ({ gpus: [], cpus: [] })), bare = (t) => short(t).replace(/GeForce |Radeon /gi, '').toLowerCase(), idOf = (i) => (i.kind === 'gpu' ? (l9.gpus.find((g) => bare(g.name) === bare(i.name)) || {}).id : l9.cpus.find((c) => bare(c) === bare(i.name)));
      box.replaceChildren(h('h2', null, 'What you have now'), tiles9([['gpu', short((S.rig.gpu || {}).name), 'Your graphics card', 'gpu'], ['cpu', short(S.rig.cpu.name), 'Your processor', 'cpu'], ['ram', `${S.rig.ram.totalGB} GB ${S.rig.ram.kind || ''}`, 'Your memory', 'ram']]), ...(try9.filter(idOf).length ? [h('h2', { style: 'margin-top:28px' }, 'Press one to see what it would do'), tiles9(try9.filter(idOf).map((i) => [i.kind, short(i.name), `About ${i.gain}% more frames${i.usd ? `, from ${money(i.usd)}` : ''}`, i.kind, () => { want[i.kind] = idOf(i); render(); }]))] : [h('p', { cls: 'soft', style: 'margin-top:18px' }, 'Pick a part above to compare it with what you have.')])); return; }
    const r = await attempt(() => call('plan', { ...want, res: S.res })); if (!r) return;
    const top = Math.max(1, ...r.fps.flatMap((f) => [f.now || 0, f.next || 0]));
    const list = (t, l) => l.length > 0 && h('section', null, h('h2', null, t), h('table', null, h('thead', null, h('tr', null, h('th', null, 'Game'), h('th', null, 'Now'), h('th', null, 'After'), h('th', { cls: 'num' }, 'Fps now'), h('th', { cls: 'num' }, 'Fps after'))), h('tbody', null, l.map((c) => h('tr', null, h('td', null, c.name), h('td', null, h('span', { cls: 'v v-' + c.from.level }, c.from.label)), h('td', null, h('span', { cls: 'v v-' + c.to.level }, c.to.label)), h('td', { cls: 'num' }, c.from.fps ? `~${c.from.fps}` : ''), h('td', { cls: 'num' }, c.to.fps ? `~${c.to.fps}` : ''))))));
    box.replaceChildren(...[r.notes.map((n) => h('div', { cls: 'notice' }, h('p', null, n))),
      h('h2', null, 'Demanding games, frames per second'), r.fps.map((f) => h('div', { cls: 'plan' }, h('b', null, f.res), h('div', null, [['Now', f.now, 'var(--edge)'], ['After', f.next, 'var(--hue)']].map(([n, v, col]) => h('div', { cls: 'planrow' }, h('span', { cls: 'small soft' }, n), h('div', { cls: 'bar tall' }, h('i', { style: `width:${(v || 0) / top * 100}%;background:${col}` })), h('b', null, v == null ? 'Unknown' : v)))), h('b', { cls: f.next >= f.now ? 't-good' : 't-bad' }, f.now ? `${f.next >= f.now ? '+' : ''}${Math.round((f.next / f.now - 1) * 100)}%` : ''))),
      h('section', null, h('h2', null, `Balance at ${S.res}: ${r.balance.title.toLowerCase()}`), h('p', { cls: 'soft' }, r.balance.text)),
      list('Games that improve', r.better), list('Games that get worse', r.worse), !r.better.length && !r.worse.length && h('p', { cls: 'soft', style: 'margin-top:24px' }, 'No game on your list changes its settings level.')].flat(9).filter(Boolean));
  };
  loadParts().then((l) => {
    const f = (id, label, now, opts, key) => h('label', { for: id }, h('span', { cls: 'small soft' }, label), sel({ id, onchange: (e) => { want[key] = e.target.value; run(); } }, [['', `Keep ${now}`], ...opts], want[key]));
    form.replaceChildren(f('pg', 'Graphics card', short((S.rig.gpu || {}).name), l.gpus.map((g) => [g.id, g.name]), 'gpu'), f('pc', 'Processor', short(S.rig.cpu.name), l.cpus.map((c) => [c, c]), 'cpu'), f('pr', 'Memory', `${S.rig.ram.totalGB} GB`, [8, 16, 32, 48, 64, 96, 128].map((n) => [String(n), `${n} GB`]), 'ram')); run();
  }).catch((e) => toast(e.message));
  return [head('Planner', 'Try any part on this PC before you spend money on it.', resPick()), isLap() && h('div', { cls: 'notice' }, h('p', null, 'This is a laptop, so its processor and graphics cannot be swapped. Use this page to see what a different PC would do for your games.'), h('div', { cls: 'row' }, h('button', { cls: 'btn quiet', onclick: () => show('build') }, 'Open the PC builder'))), form, box, h('div', { cls: 'row', style: 'margin-top:22px' }, h('button', { cls: 'btn quiet', onclick: saveBuild }, 'Save this PC to my account'), h('span', { cls: 'small soft' }, 'Only you can see it, here and on rigwingman.com.'))];
}

// ---- Tune-up ----
const SCREENS = [['display', 'Refresh rate', 'Set your monitor to its highest speed'], ['graphics', 'Graphics settings', 'Choose which card each game uses'], ['gamemode', 'Game Mode', 'Let Windows favour your game'], ['update', 'Windows Update', 'Install updates and optional drivers'], ['storage', 'Storage', 'See what fills your drive'], ['apps', 'Installed apps', 'Uninstall what you do not use'], ['cleanup', 'Disk Cleanup', 'Remove old Windows files'], ['defrag', 'Optimize drives', 'Trim SSDs and defragment hard drives'], ['devices', 'Device Manager', 'Fix or update a driver'], ['memory', 'Memory test', 'Restart and check your memory for faults'], ['events', 'Event Viewer', 'Read the full Windows error log'], ['disks', 'Disk Management', 'See every drive and partition'], ['taskmgr', 'Task Manager', 'See everything that is running'], ['info', 'System Information', 'The complete hardware list']];
function tunePage() {
  const box = h('div', null, h('p', { cls: 'soft' }, 'Reading your settings'));
  const load = async () => { const t = await attempt(() => call('tools')); if (t) paint(t); else box.replaceChildren(h('p', { cls: 't-warn' }, 'Windows did not answer. Leave this page and open it again.')); };
  const act = async (b, fn, done) => { b.disabled = true; await attempt(fn, done); await load(); };
  const gb = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`);
  const paint = (t) => {
    const ask = h('div', { cls: 'row' }, h('button', { cls: 'btn', disabled: !t.temp || !t.temp.files || t.temp.mb < 20, onclick: () => ask.replaceChildren(h('span', null, `Permanently delete ${t.temp.files.toLocaleString()} files?`), h('button', { cls: 'btn', onclick: async (e) => { e.target.disabled = true; const r = await attempt(() => call('tool-clean')); if (r) toast(`Deleted ${gb(r.mb)}`); load(); } }, 'Delete files'), h('button', { cls: 'btn quiet', onclick: () => paint(t) }, 'Cancel')) }, t.temp && t.temp.files && t.temp.mb >= 20 ? `Clear ${gb(t.temp.mb)}` : 'Nothing worth clearing'));
    box.replaceChildren(...[t.errors.length > 0 && h('p', { cls: 'small t-warn' }, t.errors.join(' ')),
      h('div', { cls: 'gauges' },
        t.power.length > 1 && h('div', { cls: 'panel', style: '--c:var(--sun)' }, h('h2', null, 'Power plan'), h('p', { cls: 'soft small' }, 'High performance can help older PCs. It uses more electricity and runs warmer.'), h('div', { cls: 'row', style: 'margin-top:12px' }, t.power.map((p) => h('button', { cls: 'btn quiet', 'aria-pressed': String(p.on), onclick: (e) => !p.on && act(e.target, () => call('tool-power', p.id), `${p.name} is on`) }, p.name)))),
        h('div', { cls: 'panel', style: '--c:var(--disk)' }, h('h2', null, 'Temporary files'), h('p', { cls: 'soft small', style: 'margin-bottom:12px' }, 'Leftovers in your temp folder that nothing has touched for three days.'), ask)),
      driverBlock(),
      h('section', null, h('h2', null, 'Apps that start with Windows'), h('p', { cls: 'soft', style: 'margin-bottom:8px' }, 'Fewer means a quicker start and more memory for games. Turning one off does not uninstall it, and you can turn it back on here.'),
        t.startup.length ? h('table', null, h('tbody', null, t.startup.map((a) => h('tr', null, h('td', null, startName(a.name), a.everyone && h('div', { cls: 'small soft' }, 'Starts for every user')), h('td', { cls: 'num' }, h('button', { cls: 'switch', role: 'switch', 'aria-checked': String(a.on), 'aria-label': `Start ${a.name} with Windows`, onclick: (e) => act(e.target, () => call('tool-startup', { place: a.place, name: a.name, on: !a.on }), `${a.name} is ${a.on ? 'off' : 'on'}`) }, a.on ? 'On' : 'Off')))))) : h('p', { cls: 'soft' }, 'No startup apps found.'), !S.rig.admin && !S.demo && h('p', { cls: 'small soft', style: 'margin-top:8px' }, 'Apps that start for every user need administrator access. ', h('button', { cls: 'link small', onclick: () => call('restart-admin').catch((e) => toast(e.message)) }, 'Restart as administrator'))),
      h('section', null, h('h2', null, 'Using the most memory now'), h('table', null, h('tbody', null, t.apps.map((a) => h('tr', null, h('td', null, a.label), h('td', { cls: 'num' }, gb(a.mb)), h('td', { cls: 'num' }, a.window && h('button', { cls: 'link', 'aria-label': `Close ${a.label}`, onclick: (e) => act(e.target, () => call('tool-close', a.name), `Asked ${a.label} to close`) }, 'Close'))))))),
      h('section', null, h('h2', null, 'Open a Windows tool'), h('div', { cls: 'tools' }, SCREENS.map(([id, n, d]) => h('button', { cls: 'tool', onclick: () => attempt(() => call('screen', id)) }, h('b', null, n), h('span', { cls: 'small soft' }, d)))))].filter(Boolean));
  };
  load();
  return [head('Tune-up', 'Changes you can make right now, for free.'), box];
}

// ---- Speed test ----
function gpuTest(ms = 6000) {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const gl = c.getContext('webgl2', { powerPreference: 'high-performance', antialias: false }); if (!gl) throw new Error('This graphics card cannot run the test.');
  const make = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('The graphics test could not start.'); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}'));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform float t;out vec4 o;void main(){vec2 u=(gl_FragCoord.xy-vec2(640,360))/360.;vec3 a=vec3(0);for(int j=0;j<6;j++){vec2 z=u*(1.+.1*float(j))+t*.01;for(int i=0;i<40;i++){z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)*.6+u+sin(z.yx*3.+t)*.2;a+=.002/(.1+abs(z.xyx));}}o=vec4(a,1);}'));
  gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); const time = gl.getUniformLocation(p, 't'), px = new Uint8Array(4);
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  return new Promise((ok, no) => {
    let n = 0; const from = performance.now();
    // Short bursts with a pause between them keep the window responsive.
    const step = () => {
      if (gl.isContextLost()) return no(new Error('The graphics driver stopped the test.'));
      const burst = performance.now(); do { gl.uniform1f(time, n * 0.05); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); n++; } while (performance.now() - burst < 40);
      const gone = performance.now() - from; if (gone < ms) setTimeout(step); else { gl.getExtension('WEBGL_lose_context')?.loseContext(); ok({ score: Math.round(n / gone * 1000 * 10), name }); }
    }; step();
  });
}
const KINDS = [['single', 'Processor, one core', 'Matters most for games'], ['multi', 'Processor, all cores', 'Streaming, video and multitasking'], ['gpu', 'Graphics card', 'Drawing power'], ['disk', 'Drive writing', 'Installs and downloads, in MB per second']];
function speedPage() {
  const box = h('div', null), line = h('p', { cls: 'soft', role: 'status' });
  const paint = (l) => {
    if (!l.length) return box.replaceChildren(h('p', null, 'Press Run speed test. Then run it again after an upgrade or a settings change, and this page shows the difference.'), tiles9([['cpu', 'Processor', 'How fast it thinks, with one core and with all of them', 'cpu'], ['gpu', 'Graphics card', 'How fast it draws a hard picture', 'gpu'], ['disk', 'Drive', 'How fast it reads and writes', 'disk']]));
    const [a, b] = l;
    box.replaceChildren(h('div', { cls: 'gauges' }, KINDS.map(([k, n, d], i) => { const p = b && a[k] && b[k] ? Math.round((a[k] / b[k] - 1) * 100) : null; return h('div', { cls: 'panel', style: `--c:var(--${['cpu', 'cpu', 'gpu', 'disk'][i]})` }, h('div', { cls: 'gauge-top' }, h('div', null, h('h2', null, n), h('div', { cls: 'small soft' }, d)), h('div', { cls: 'num' }, h('div', { cls: 'big' }, a[k] == null ? '--' : a[k].toLocaleString()), p != null && h('div', { cls: 'small ' + (p > 7 ? 't-good' : p < -7 ? 't-warn' : 'soft') }, Math.abs(p) <= 7 ? 'About the same as last time' : `${p > 0 ? '+' : ''}${p}% from last time`)))); })),
      l.length > 1 ? h('section', null, h('h2', null, 'Past results'), h('table', null, h('thead', null, h('tr', null, h('th', null, 'When'), KINDS.map(([, n]) => h('th', { cls: 'num' }, n)))), h('tbody', null, l.map((x) => h('tr', null, h('td', null, new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })), KINDS.map(([k]) => h('td', { cls: 'num' }, x[k] == null ? '--' : x[k].toLocaleString()))))))) : '', b && KINDS.some(([k]) => a[k] && b[k] && a[k] < b[k] * .9) && h('p', { cls: 'small soft' }, 'A lower score is nearly always heat, battery power or another program at work. Close what you can, wait five minutes and run it again.'));
  };
  call('bench-list').then(paint).catch(() => {});
  const start = async (e) => {
    const btn = e.currentTarget; btn.disabled = true; const r = {}, bad = [];
    for (const [say, fn] of [['Testing the processor', async () => Object.assign(r, await call('bench', 'cpu'))], ['Testing the graphics card', async () => { const g = await gpuTest(); r.gpu = g.score; every.gpuName = g.name; }], ['Testing the drive', async () => Object.assign(r, await call('bench', 'disk'))]]) { line.textContent = say + '. Leave the PC alone for a moment.'; try { await fn(); } catch (x) { bad.push(x.message); } }
    line.textContent = bad.length ? bad.join(' ') : every.gpuName ? `Finished. The graphics test ran on ${every.gpuName.replace(/^ANGLE \([^,]*,\s*|\s*(\(0x|Direct3D|,).*$/g, '')}.` : 'Finished.'; btn.disabled = false;
    const l = await attempt(() => call('bench-save', r)); if (l) paint(l);
  };
  return [head('Speed test', 'Takes about 20 seconds. Close your games first.', h('button', { cls: 'btn', onclick: start }, 'Run speed test')), line, box, h('p', { cls: 'small soft', style: 'margin-top:20px' }, 'These scores are for comparing this PC with itself over time. They do not match scores from other test programs. The drive test writes a 512 MB file and deletes it.')];
}

// ---- Temperature history and raw sensors (shown on Temps) ----
let hours = 24, showAll = false;
function lines(d) {
  const w = 1000, hh = 220, span = Date.now() - d.from, y = (t) => hh - 20 - (Math.min(100, Math.max(20, t)) - 20) / 80 * (hh - 30), x = (t) => (t - d.from) / span * (w - 50) + 50;
  // Break the line where the PC was off instead of drawing across the gap.
  const gap = Math.max(5 * 6e4, span / 300 * 3), path = (k) => { let out = '', was = 0; for (const r of d.rows) { if (r[k] == null) continue; out += `${was && r[0] - was < gap ? 'L' : 'M'}${x(r[0]).toFixed(1)} ${y(r[k]).toFixed(1)}`; was = r[0]; } return out; };
  return h('svg', { viewBox: `0 0 ${w} ${hh}`, cls: 'hist', role: 'img', 'aria-label': `Temperature over the last ${hours} hours. Highest processor ${deg(d.maxCpu)}, highest graphics card ${deg(d.maxGpu)}.` }, [40, 60, 80, 100].map((t) => [h('line', { x1: 50, x2: w, y1: y(t), y2: y(t), stroke: 'var(--lift)' }), h('text', { x: 0, y: y(t) + 5, fill: 'var(--soft)', 'font-size': 14 }, deg(t))]), h('path', { d: path(1), fill: 'none', stroke: 'var(--tcpu)', 'stroke-width': 3 }), h('path', { d: path(2), fill: 'none', stroke: 'var(--tgpu)', 'stroke-width': 3 }));
}
function historyBlock() {
  const box = h('div', null);
  const load = async () => { const d = await attempt(() => call('history', hours)); if (!d) return; const any = d.rows.some((r) => r[1] != null || r[2] != null); if (!any && S.live && S.live.cpuTemp == null && S.live.gpuTemp == null) return box.replaceChildren(h('p', { cls: 'soft' }, 'Nothing to show yet, because this PC shares no temperatures so far.')); box.replaceChildren(d.rows.length > 1 ? h('div', null, lines(d), h('div', { cls: 'histkey' }, h('span', null, h('i', { cls: 'dot', style: 'background:var(--tcpu)' }), `Processor, highest ${deg(d.maxCpu)}`), h('span', null, h('i', { cls: 'dot', style: 'background:var(--tgpu)' }), `Graphics card, highest ${deg(d.maxGpu)}`), h('button', { cls: 'link small', onclick: () => attempt(() => call('save-history')).then((ok) => ok && toast('History saved')) }, 'Save as spreadsheet'))) : h('p', { cls: 'soft' }, 'History builds up while RigWingman is open. Come back in a few minutes.')); };
  load();
  return h('section', null, h('div', { cls: 'sub' }, h('h2', null, 'Temperature history'), h('div', { cls: 'seg', role: 'group', 'aria-label': 'Time span' }, [[1, 'Hour'], [24, 'Day'], [168, 'Week']].map(([n, t]) => h('button', { 'aria-pressed': String(hours === n), onclick: (e) => { hours = n; for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target)); load(); } }, t)))), box);
}
const UNITS = { Load: '%', Fan: ' rpm', Clock: ' MHz', Power: ' W', SmallData: ' MB', Data: ' GB', Level: '%' };
async function paintSensors() {
  const box = document.querySelector('#allsens'); if (!box || !showAll) return;
  let l; try { l = await call('sensors'); } catch { return; }
  const f = (t, v) => (t === 'Temperature' ? deg(v) : (v == null ? '--' : (Math.round(v * 10) / 10).toLocaleString()) + (UNITS[t] || ''));
  box.replaceChildren(l.length ? h('div', null, l.map((x) => h('div', { style: 'margin-top:18px' }, h('h3', null, x.name), h('table', null, h('thead', null, h('tr', null, h('th', null, 'Sensor'), h('th', { cls: 'num' }, 'Now'), h('th', { cls: 'num' }, 'Lowest'), h('th', { cls: 'num' }, 'Highest'))), h('tbody', null, x.rows.map(([t, n, v, lo, hi]) => h('tr', null, h('td', null, n, h('span', { cls: 'small soft' }, ` ${({ SmallData: 'memory', Data: 'memory' })[t] || t.toLowerCase()}`)), [v, lo, hi].map((y) => h('td', { cls: 'num' }, f(t, y)))))))))) : h('p', { cls: 'soft' }, 'No sensor readings yet.'));
}
function sensorsBlock() {
  setTimeout(paintSensors);
  return h('section', null, h('div', { cls: 'row' }, h('h2', null, 'Every sensor'), h('button', { cls: 'btn quiet', 'aria-expanded': String(showAll), onclick: (e) => { showAll = !showAll; e.target.textContent = showAll ? 'Hide' : 'Show'; e.target.setAttribute('aria-expanded', String(showAll)); if (showAll) paintSensors(); else $('#allsens').replaceChildren(); } }, showAll ? 'Hide' : 'Show'), showAll && h('button', { cls: 'link', onclick: () => attempt(() => call('reset-extremes'), 'Lowest and highest cleared') }, 'Clear lowest and highest')), h('p', { cls: 'soft' }, 'The raw readings from every chip, for people who want all of it.'), h('div', { id: 'allsens' }));
}
const overlayButton = () => h('button', { cls: 'btn quiet', 'aria-pressed': String(!!S.overlay), onclick: () => attempt(() => call('overlay')) }, S.overlay ? 'Hide overlay' : 'Show overlay in games');

// ---- Add your own game ----
function addGame() {
  const d = h('details', { cls: 'issue plain', style: 'margin-top:28px' }, h('summary', null, 'Add a game that is not on Steam'), h('div', null, h('p', { cls: 'soft' }, 'Copy the recommended specs from the game\u2019s website.'), h('form', { cls: 'fields', style: 'margin-top:12px', onsubmit: async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { await call('add-game', f); toast(`${f.name} added`); S.games = null; render(); } catch (x) { toast(x.message); } } })));
  loadParts().then((l) => { const f = d.querySelector('form'), lab = (t, el) => h('label', null, h('span', { cls: 'small soft' }, t), el); f.replaceChildren(lab('Name', h('input', { type: 'text', name: 'name', required: true, maxlength: 80 })), lab('Recommended graphics card', sel({ name: 'recGpu', required: true }, [['', 'Choose'], ...l.gpus.map((g) => [g.id, g.name])], '')), lab('Recommended processor', sel({ name: 'recCpu', required: true }, [['', 'Choose'], ...l.cpus.map((c) => [c, c])], '')), lab('Memory in GB', h('input', { type: 'number', name: 'ram', min: 0, max: 512, value: 16 })), lab('Space needed in GB', h('input', { type: 'number', name: 'gb', min: 0, max: 4000, value: 50 })), h('button', { cls: 'btn' }, 'Add game')); }).catch(() => {});
  return d;
}

// ---- Price watch (shown on Deals) ----
const watchPart = (name, max) => attempt(() => call('watch', name, max)).then((l) => { if (l) { S.watch = l; toast(max === null ? `Stopped watching ${name}` : `Watching ${name} under ${money(max)}`); } return l; });
function watchBlock() {
  return h('section', { cls: 'card9' }, drawn('tag', 120), h('div', { cls: 'grow' }, h('h2', null, 'Price watch'), h('p', { cls: 'soft' }, 'Type a part and the most you want to pay, then press Watch price. RigWingman looks every half hour while it is open, and tells you when it is that cheap.'),
    S.watch.length > 0 && h('table', { style: 'margin-top:10px' }, h('tbody', null, S.watch.map((w) => h('tr', null, h('td', null, w.name), h('td', null, `${money(w.max)} or less`), h('td', { cls: 'num' }, h('button', { cls: 'link', 'aria-label': `Stop watching ${w.name}`, onclick: () => watchPart(w.name, null).then(render) }, 'Stop watching')))))),
    h('form', { cls: 'row', style: 'margin-top:12px', onsubmit: (e) => { e.preventDefault(); watchPart(e.target.part.value, +e.target.max.value).then((l) => l && render()); } }, h('input', { type: 'text', name: 'part', 'aria-label': 'Part name', placeholder: 'Part, such as RTX 5070', required: true, style: 'width:260px' }), h('input', { type: 'number', name: 'max', 'aria-label': 'Highest price in dollars', placeholder: 'Highest price', min: 1, required: true, style: 'width:150px' }), h('button', { cls: 'btn quiet' }, 'Watch price'))));
}

// ---- Settings ----
function applyLook() { document.documentElement.dataset.theme = S.set.theme; still(); }
function settingsPage() {
  const s = S.set, put = async (c) => { const r = await attempt(() => call('settings', c)); if (r) { S.set = r; applyLook(); } return r; };
  const row = (t, d, ctl) => h('div', { cls: 'setrow' }, h('div', null, h('div', null, t), d && h('div', { cls: 'small soft' }, d)), ctl);
  const flip = (k, t) => h('button', { cls: 'switch', role: 'switch', 'aria-checked': String(s[k]), 'aria-label': t, onclick: () => put({ [k]: !s[k] }).then(render) }, s[k] ? 'On' : 'Off');
  const flip9 = (k, on) => h('button', { cls: 'switch', role: 'switch', 'aria-checked': String(s[k] !== 'none'), 'aria-label': 'Character in the corner', onclick: () => put({ [k]: s[k] === 'none' ? on : 'none' }).then(() => { render(); mateDraw(); }) }, s[k] === 'none' ? 'Off' : 'On');
  const F = s.unit === 'F', toU = (c) => (F ? Math.round(c * 1.8 + 32) : c), toC = (v) => (F ? Math.round((v - 32) / 1.8) : +v);
  const lim = (k, t) => row(t, null, h('span', { cls: 'row' }, h('input', { type: 'number', 'aria-label': `${t} limit`, min: toU(40), max: toU(110), value: toU(s[k]), style: 'width:90px', onchange: async (e) => { const c = toC(+e.target.value); if (!(c >= 40 && c <= 110)) { toast(`Use a number from ${toU(40)} to ${toU(110)}`); e.target.value = toU(S.set[k]); return; } await put({ [k]: c }); toast('Limit saved'); } }), F ? '°F' : '°C'));
  const over = h('div', null);
  loadParts().then((l) => { const g = (S.rig.detected || {}); const pick = (k, t, ok, opts) => row(t, ok ? 'Recognized. Change it only if it is wrong.' : 'Not recognized. Pick the closest match so estimates work.', sel({ 'aria-label': t, onchange: async (e) => { if (await put({ [k]: e.target.value })) boot('settings'); } }, [['', 'Detect it for me'], ...opts], s[k])); over.replaceChildren(pick('gpuAs', 'Graphics card', g.gpu, l.gpus.map((x) => [x.id, x.name])), pick('cpuAs', 'Processor', g.cpu, l.cpus.map((x) => [x, x]))); }).catch(() => {});
  const group = (t, ...k) => h('section', null, h('h2', null, t), k);
  return [head('Settings'), h('div', { cls: 'settings' }, ownGroup(group),
    group('Look', row('Theme', null, h('div', { cls: 'seg', role: 'group', 'aria-label': 'Theme' }, [['arcade', 'Arcade'], ['board', 'Board'], ['midnight', 'Midnight'], ['ember', 'Ember'], ['daylight', 'Daylight']].map(([v, n]) => h('button', { 'aria-pressed': String(s.theme === v), onclick: () => put({ theme: v }).then(render) }, n)))), row('Backgrounds', 'Pick a scene for the header and one for the page, or use your own picture.', h('button', { cls: 'btn quiet', onclick: () => looksBox() }, 'Change background')), row('This PC is', S.rig.system.found === S.rig.system.laptop ? 'Found by itself. Change it only if it is wrong.' : 'You corrected this. Your advice follows it.', h('div', { cls: 'seg', role: 'group', 'aria-label': 'This PC is' }, [['laptop', 'A laptop'], ['desktop', 'A desktop']].map(([v, n]) => h('button', { 'aria-pressed': String(isLap() === (v === 'laptop')), onclick: () => put({ really: (v === 'laptop') === S.rig.system.found ? 'auto' : v, shape: 'auto' }).then(() => boot('settings')) }, n)))), row('Show it as', 'Only the picture changes. Your advice stays made for the real PC.', h('div', { cls: 'seg', role: 'group', 'aria-label': 'Show my PC as' }, [['laptop', 'Laptop'], ['desktop', 'Desktop']].map(([v, n]) => h('button', { 'aria-pressed': String(seemsLap() === (v === 'laptop')), onclick: () => put({ shape: (v === 'laptop') === isLap() ? 'auto' : v }).then(render) }, n)))), row('PC picture', null, h('div', { cls: 'seg', role: 'group', 'aria-label': 'PC picture' }, [['real', 'Realistic'], ['blocks', 'Blocks']].map(([v, n]) => h('button', { 'aria-pressed': String(s.picture === v), onclick: () => put({ picture: v }).then(render) }, n)))), row('Moving parts', 'Spinning fans and flowing coolant. They pause by themselves whenever you switch to a game.', flip('motion', 'Moving parts')), row('Temperature', null, h('div', { cls: 'seg', role: 'group', 'aria-label': 'Temperature unit' }, [['C', 'Celsius'], ['F', 'Fahrenheit']].map(([v, n]) => h('button', { 'aria-pressed': String(s.unit === v), onclick: () => put({ unit: v }).then(render) }, n))))),
    group('Heat alerts', row('Notify me when a part runs hot', null, flip('alerts', 'Heat alerts')), s.alerts && [lim('cpuMax', 'Processor'), lim('gpuMax', 'Graphics card'), lim('diskMax', 'Drives')]),
    group('Game overlay', row('Overlay', 'Ctrl+Shift+F10 shows or hides it. Use borderless or windowed mode in your game.', overlayButton()), row('Position', null, sel({ 'aria-label': 'Overlay position', onchange: (e) => put({ overlayCorner: e.target.value }) }, [['top-left', 'Top left'], ['top-right', 'Top right'], ['bottom-left', 'Bottom left'], ['bottom-right', 'Bottom right']], s.overlayCorner))),
    group('Frame rate', fpsSetting(row, flip)),
    group('Controller and TV', tvRows(row)),
    !isOff('library') && group('Library', row('Clicking a game\u2019s cover', null, h('div', { cls: 'seg', role: 'group', 'aria-label': 'Clicking a cover' }, [[true, 'Starts it'], [false, 'Opens its page']].map(([v, n]) => h('button', { 'aria-pressed': String(s.coverPlays === v), onclick: () => put({ coverPlays: v }).then(render) }, n)))), row('Open RigWingman on', null, h('div', { cls: 'seg', role: 'group', 'aria-label': 'First page' }, [['library', 'My games'], ['overview', 'My PC']].map(([v, n]) => h('button', { 'aria-pressed': String(s.home === v), onclick: () => put({ home: v }).then(render) }, n))))),
    group('Age ratings', ageRow(row)),
    group('Playing games', row('Switch to Max when I play', 'Your mode comes back when you close the game.', flip('autoPerf', 'Switch to Max when I play')), row('Record play sessions', 'Saves how long you played, your temperatures and what held your PC back. It stays on this PC.', flip('trackPlay', 'Record play sessions')), row('Show the overlay when a game starts', null, flip('overlayPlay', 'Show the overlay when a game starts')), row('Saved sessions', null, h('button', { cls: 'btn quiet', onclick: async (e) => { const b = e.currentTarget; if (b.dataset.sure) { await attempt(() => call('library-forget'), 'Sessions deleted'); lib = null; render(); } else { b.dataset.sure = '1'; b.textContent = 'Press again to delete them all'; } } }, 'Delete sessions'))),
    group('Running in the background', lightRow(row), row('Keep running when I close the window', 'RigWingman stays beside the clock, so alerts, history and price watch carry on.', flip('tray', 'Keep running in the background')), row('Start with Windows', null, flip('autostart', 'Start with Windows'))),
    !isOff('ask') && group('Wingman', row('Character, personality and voice', null, h('button', { cls: 'btn quiet', onclick: () => mateBox() }, 'Choose')), row('Character in the corner', null, flip9('mate', 'bolt')), s.mate !== 'none' && [row('Moving character', 'Off keeps the picture still.', flip('mateMove', 'Moving character')), row('Tips from Wingman', 'A short tip the first time you open a page, and a word when a part runs hot.', flip('mateTips', 'Tips from Wingman'))], SPEECH && row('Read answers aloud', null, flip('speak', 'Read answers aloud'))),
    group('Language', tongueRow(row)),
    group('Problem reports', slipRow(), voteRow()),
    group('My parts', over),
    group('Suggestions', row('Hidden suggestions', S.a.health.hidden ? `${S.a.health.hidden} hidden right now.` : 'None hidden right now.', h('button', { cls: 'btn quiet', onclick: async () => { await attempt(() => call('show-hidden'), 'All suggestions are back'); await analyze(); render(); } }, 'Show them again'))),
    group('About', row(`RigWingman ${S.version}`, 'Free to use. Copyright 2026\u20132027 Julian Anzaldua. All rights reserved.', h('div', { cls: 'row' }, h('button', { cls: 'btn quiet', onclick: async () => { try { const u = await call('update'); S.update = u; nav(); if (u) go(u.url); else toast('You have the newest version'); } catch { toast('GitHub could not be reached'); } } }, 'Check for updates'), h('button', { cls: 'link', onclick: () => go('https://github.com/anzalduajulian15-creator/RigScout') }, 'View on GitHub'))), S.support && row('Support RigWingman', 'It is free. If it saved you money, you can chip in.', h('button', { cls: 'btn', onclick: () => go(S.support) }, 'Support'))))];
}

// RigWingman is for 13 and up. Games rated higher wait behind this switch.
let ageNow = null;
function ageRow(row) {
  if (!ageNow) call('age').then((r) => { ageNow = r; if (S.page === 'settings') render(); }).catch(() => {}); const r = ageNow || {}, back = () => { ageNow = null; seenPics.clear(); render(); };
  return row('Games rated above 13', r.minor ? 'Hidden, because these are for people 18 and older.' : 'Shown only to people 18 and older. Adults-only games never appear. Games you already own stay in your library.', !r.minor && h('div', { cls: 'seg', role: 'group', 'aria-label': 'Games rated above 13' }, [[false, 'Hidden'], [true, 'Shown']].map(([v, n]) => h('button', { 'aria-pressed': String(!!r.on === v), onclick: () => (v === !!r.on ? null : v ? ageBox(back) : call('age-off').then(() => { S.games = null; back(); })) }, n))));
}

// ---- Fix it ----
const HUES = ['cpu', 'gpu', 'disk', 'ram', 'board', 'sun'];
function fixPage() {
  const H = S.a.health;
  return [head('Fix it', H.issues.length ? `Tell RigWingman what is wrong. It also found ${H.issues.length} thing${H.issues.length > 1 ? 's' : ''} to look at on this PC.` : 'Tell RigWingman what is wrong. The scan itself found no problems.', h('button', { cls: 'btn quiet', onclick: () => boot() }, 'Check again')),
    fixerBlock(), H.issues.length > 0 && h('div', { style: 'margin-top:28px' }, h('h2', { style: 'margin-bottom:12px' }, 'Found on this PC'), H.issues.map((i, k) => issue(i, k === 0 && !fxNow))), crashBlock(), whyBlock(), codeBlock(), repairBlock()];
}

// ---- Internet ----
const NETSTEP = { ping: 'Checking your router and ping', regions: 'Measuring game regions around the world', down: 'Testing download', up: 'Testing upload' }, GRADE = { great: 'Great', ok: 'Good', poor: 'Not ideal', no: 'Not enough' };
const mbps = (v) => (v == null ? '--' : v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)), ms = (v) => (v == null ? '--' : v < 1 ? '<1' : Math.round(v));
let netRun = null, netLast = null; const pings = [];
function pingChart() {
  const w = 1000, hh = 130, top = Math.max(60, ...pings.filter((x) => x != null)) * 1.1, x = (i) => (60 - pings.length + i) / 59 * w, y = (v) => hh - 6 - v / top * (hh - 16); let d = '', on = false;
  pings.forEach((v, i) => { if (v == null) { on = false; return; } d += `${on ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; on = true; });
  return h('svg', { viewBox: `0 0 ${w} ${hh}`, cls: 'hist', 'aria-hidden': 'true' }, h('path', { d: `M0 ${y(50)}H${w}`, stroke: 'var(--edge)', 'stroke-dasharray': '6 8', fill: 'none' }), h('path', { d, fill: 'none', stroke: 'var(--hue)', 'stroke-width': 3, 'stroke-linejoin': 'round' }), pings.map((v, i) => v == null && h('rect', { x: x(i) - 4, y: 4, width: 8, height: hh - 8, fill: 'var(--bad)', opacity: .7 })));
}
function paintLive() {
  const b = $('#liveping'); if (!b) return; const good = pings.filter((x) => x != null), last = pings[pings.length - 1];
  b.replaceChildren(h('div', { cls: 'gauge-top' }, h('div', null, h('h2', null, 'Live ping'), h('div', { cls: 'small soft' }, 'The last minute. The dashed line is 50 ms. Red marks a reply that never came.')), h('div', { cls: 'num' }, h('span', { cls: 'big ' + (!pings.length ? '' : last == null ? 't-bad' : last <= 50 ? 't-good' : last <= 100 ? 't-warn' : 't-bad') }, pings.length ? (last == null ? 'Lost' : ms(last)) : '--'), last != null && ' ms')), pingChart(), good.length > 4 ? h('div', { cls: 'small soft' }, `Best ${ms(Math.min(...good))} ms, worst ${ms(Math.max(...good))} ms`) : '');
}
window.rig.on('netping', (v) => { pings.push(v); if (pings.length > 60) pings.shift(); paintLive(); });
window.rig.on('netstep', (x) => { netRun = x; const b = $('#netrun'); if (b) b.replaceChildren(...netProgress()); });
const netProgress = () => { const k = Object.keys(NETSTEP), i = Math.max(0, netRun ? k.indexOf(netRun.name) : 0); return [h('h2', null, NETSTEP[k[i]]), h('div', { cls: 'big', style: 'margin:6px 0 12px' }, netRun && netRun.value ? `${mbps(netRun.value)} Mbps` : '\u00a0'), h('div', { cls: 'steps4' }, k.map((_, n) => h('i', { cls: n < i ? 'done' : n === i ? 'now' : '' })))]; };
async function runNet() { netRun = { name: 'ping' }; render(); main.scrollTop = 0; const r = await attempt(() => call('net-test')); netRun = null; if (r) netLast = r; if (S.page === 'net') render(); }
const netIssue = (i, open) => h('details', { cls: 'issue ' + i.level, open }, h('summary', null, h('span', null, i.title), i.cost && h('span', { cls: 'tag free' }, i.cost)), h('div', null, h('p', { cls: 'soft' }, i.why), steps(i), h('p', { cls: 'small soft', style: 'margin-top:8px' }, `Time: ${i.time}. Difficulty: ${i.skill.toLowerCase()}.`), h('div', { cls: 'acts' }, i.actions.map((a, k) => doAct(a, k === 0)), h('button', { cls: 'btn quiet', onclick: runNet }, 'Test again'), copySteps(i))));
function netPage() {
  call('net-live', true).catch(() => {}); setTimeout(paintLive);
  if (!netLast && !netRun) call('net-last').then((r) => { if (r && !netLast && !netRun) { netLast = r; if (S.page === 'net') render(); } }).catch(() => {});
  const n = netLast, j = n && n.judge, btn = h('button', { cls: 'btn', disabled: !!netRun, onclick: runNet }, n ? 'Test again' : 'Test my internet'), when = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const live = h('div', { cls: 'panel', id: 'liveping', style: '--c:var(--cool)' });
  if (netRun) return [head('Internet', 'Testing takes about 25 seconds. Leave downloads and streams paused.', btn), h('div', { cls: 'panel', id: 'netrun', role: 'status', style: '--c:var(--hue);margin-bottom:24px' }, netProgress()), live];
  if (!n) return [head('Internet', 'Find out if your connection is good enough for gaming, and what to fix if it is not.', btn), h('div', { cls: 'notice' }, h('h3', null, 'What the test does'), h('p', { cls: 'soft' }, 'It checks your router, measures ping to game regions around the world, then downloads and uploads for a few seconds. On a fast connection that can use up to 700 MB, so skip it on a limited data plan. The speed part runs against Cloudflare, which sees your internet address and the result, as any speed test does.')), whyBlock(), h('section', null, live)];
  const num = (t, v, u, d, c) => h('div', { cls: 'panel', style: `--c:var(--${c})` }, h('div', { cls: 'soft' }, t), h('div', null, h('span', { cls: 'big' }, v), v !== '--' && ` ${u}`), h('div', { cls: 'small soft' }, d)), best = Math.min(...n.regions.map((x) => x.ping ?? 1e9));
  return [head(j.title, j.text, btn),
    h('div', { cls: 'four' }, num('Ping', ms(n.ping), 'ms', n.jitter == null ? 'Lower is better' : `Varies by ${ms(n.jitter)} ms`, 'gpu'), num('Lost data', n.loss == null ? '--' : String(n.loss), '%', n.loss == null ? 'Your network hides this' : 'Should be 0', 'cpu'), num('Download', mbps(n.down), 'Mbps', j.gameTime ? `A 100 GB game takes about ${j.gameTime}` : 'Could not be measured', 'board'), num('Upload', mbps(n.up), 'Mbps', 'Matters for streaming and calls', 'disk')),
    j.uses.length > 0 && h('section', null, h('h2', null, 'What it is good for'), h('div', { cls: 'uses' }, j.uses.map((x) => h('div', { cls: 'use' }, h('div', null, h('b', null, x.name), h('div', { cls: 'small soft' }, x.why)), h('span', { cls: 'v g-' + x.grade }, GRADE[x.grade]))))),
    j.problems.length > 0 && h('section', null, h('h2', null, 'What to fix'), j.problems.map((i, k) => netIssue(i, k === 0))),
    whyBlock(), wifiBlock(), h('section', null, h('h2', null, 'Ping by game region'), h('p', { cls: 'soft', style: 'margin-bottom:10px' }, 'In a game\u2019s settings, pick the region with the shortest bar. Each game places its own servers, so its number can differ a little.'), h('div', { cls: 'regs' }, [...n.regions].sort((a, b) => (a.ping ?? 1e9) - (b.ping ?? 1e9)).map((x) => [h('span', null, x.name), h('div', { cls: 'bar tall' }, h('i', { style: `width:${x.ping == null ? 0 : Math.max(2, Math.min(100, x.ping / 3))}%;background:var(--${x.ping === best ? 'good' : 'cool'})` })), h('b', { cls: 'num' }, x.ping == null ? 'No reply' : `${x.ping} ms`)]))), h('section', null, live),
    h('section', null, h('h2', null, 'Your connection'), h('div', { cls: 'reqs' }, [['Connected by', n.type ? n.type + (n.band ? `, ${n.band}` : '') : null], ['Wi-Fi strength', n.signal != null ? `${n.signal}%` : n.wifiHidden ? 'Hidden by Windows' : null], ['Link to your router', n.linkMbps ? `${n.linkMbps.toLocaleString()} Mbps` : null], ['Reply from your router', n.routerPing != null ? `${ms(n.routerPing)} ms` : null], ['Ping while downloading', n.loadedPing != null ? `${ms(n.loadedPing)} ms` : null], ['Tested', when(n.at)], ['Data used', `${Math.round(n.used / 1e6)} MB`]].filter((x) => x[1]).map(([a, b]) => [h('span', null, a), h('span', null, b)])),
      n.wifiHidden && h('p', { cls: 'small soft' }, 'Windows 11 only shares Wi-Fi strength while location is on. RigWingman never reads your location. ', h('button', { cls: 'link small', onclick: () => attempt(() => call('screen', 'location')) }, 'Open location settings')), n.notes.length > 0 && h('p', { cls: 'small t-warn' }, n.notes.join('. '))),
    n.past.length > 1 && h('section', null, h('h2', null, 'Past tests'), h('table', null, h('thead', null, h('tr', null, h('th', null, 'When'), ['Ping', 'Lost', 'Download', 'Upload'].map((t) => h('th', { cls: 'num' }, t)))), h('tbody', null, n.past.slice(0, 10).map((x) => h('tr', null, h('td', null, when(x.at)), h('td', { cls: 'num' }, `${ms(x.ping)} ms`), h('td', { cls: 'num' }, x.loss == null ? '--' : `${x.loss}%`), h('td', { cls: 'num' }, `${mbps(x.down)} Mbps`), h('td', { cls: 'num' }, `${mbps(x.up)} Mbps`))))))];
}

// ---- Share ----
const shareRig = () => showPicture('Share my rig', 'share', 'A picture of your PC with its score, parts and frame rates', 'It shows your parts and score. It holds nothing personal.');
async function showPicture(title, what, alt, note, arg) {
  const d = h('dialog', { cls: 'share', 'aria-label': title }, h('h2', null, title), h('p', { cls: 'soft' }, 'Making your picture')); document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
  const close = h('button', { cls: 'btn quiet', onclick: () => d.close() }, 'Close');
  try { const url = await call(what, arg === undefined ? S.res : arg); d.replaceChildren(h('h2', null, title), h('img', { src: url, alt }), h('p', { cls: 'small soft' }, note), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: (e) => attempt(() => call('share-copy')).then((r) => { if (r !== undefined) e.target.textContent = 'Copied. Now paste it anywhere'; }) }, 'Copy picture'), h('button', { cls: 'btn quiet', onclick: () => attempt(() => call('share-save')) }, 'Save picture'), close)); } catch (e) { d.replaceChildren(h('h2', null, /come back|first\b/i.test(e.message) ? 'Nothing to show yet' : 'The picture could not be made'), h('p', null, e.message), h('div', { cls: 'row' }, close)); }
}
