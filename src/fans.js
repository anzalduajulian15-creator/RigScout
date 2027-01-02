// Fan control. The work and every safety rule live in native/fans.ps1; this part keeps your choices and passes them on.
const { spawn, execFile } = require('child_process'), A = require('./lib/analyze');
const PRESETS = { quiet: [[35, 30], [55, 35], [70, 55], [80, 80], [85, 100]], balanced: [[35, 35], [50, 45], [65, 65], [75, 85], [83, 100]], cool: [[30, 45], [45, 60], [60, 80], [70, 95], [75, 100]] }, MODES = ['auto', 'quiet', 'balanced', 'cool', 'fixed', 'curve'], ID = /^\/[\w./-]{3,120}$/;
const num = (v, a, b) => Math.round(Math.min(b, Math.max(a, +v || 0)));
// A curve always climbs: hotter never means slower.
function curve(l) { const p = [].concat(l || []).filter((x) => Array.isArray(x) && Number.isFinite(+x[0]) && Number.isFinite(+x[1])).slice(0, 8).map(([t, s]) => [num(t, 20, 90), num(s, 30, 100)]).sort((a, b) => a[0] - b[0]); if (p.length < 2) return PRESETS.balanced; for (let i = 1; i < p.length; i++) p[i][1] = Math.max(p[i][1], p[i - 1][1]); return p; }
function clean(c) { c = c || {}; const mode = MODES.includes(c.mode) ? c.mode : 'auto'; return { mode, pct: num(c.pct ?? 60, 30, 100), source: ['cpu', 'gpu', 'hot'].includes(c.source) ? c.source : 'hot', points: curve(c.points || PRESETS.balanced), name: c.name ? String(c.name).replace(/[\u0000-\u001f<>]/g, '').slice(0, 24) : null }; }
const toPlan = (f) => (PRESETS[f.mode] ? { mode: 'curve', source: f.source, points: PRESETS[f.mode] } : { mode: f.mode, source: f.source, pct: f.pct, points: f.points });
module.exports = function makeFans({ prefs, savePrefs, send, notify, PS, psArgs, DEMO, store }) {
  const own = () => (prefs.fans ||= { on: false, set: {} }), demo = DEMO ? require('./lib/demo').fans : null; let proc = null, last = null, why = null, held = false;
  const view = () => { const l = DEMO ? demo : last || { fans: [] }, o = own(); return { ...l, store: !!store, on: !!o.on, running: DEMO ? !!o.on : !!proc, why, presets: PRESETS, fans: [].concat(l.fans || []).map((f) => { const c = clean(o.set[f.id]); return { ...f, ...c, name: c.name || f.name }; }) }; };
  const tell = () => { if (proc) proc.stdin.write(JSON.stringify(Object.fromEntries(Object.entries(own().set).map(([k, v]) => [k, toPlan(clean(v))]))) + '\n'); };
  function start() {
    if (proc || held || DEMO || store || process.platform !== 'win32' || !Object.values(own().set).some((x) => clean(x).mode !== 'auto')) return; why = null; let buf = '';
    const p = proc = spawn(PS, psArgs('fans.ps1', '-Action', 'run', '-ParentPid', String(process.pid)), { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); p.stdin.on('error', () => {}); p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1); let j; try { j = A.normalize(JSON.parse(s)); } catch { continue; } if (j.fans) { const was = last && last.hot; last = { ...j, fans: [].concat(j.fans) }; if (j.hot && !was) notify('Your PC is hot, so the fans are on full', 'RigWingman goes back to your settings once it cools down.', 'fans'); } if (j.stopped) why = 'RigWingman could not read a temperature, so your PC controls its fans again.'; if (j.error) why = String(j.error).slice(0, 200); send('fans', view()); } });
    const end = () => { if (proc === p) { proc = null; send('fans', view()); } }; p.on('close', end); p.on('error', end); tell();
  }
  // Closing its input makes the script hand every fan back before it ends. It is never killed.
  const stop = () => { const p = proc; proc = null; if (p) p.stdin.end(); };
  return {
    async get() { if (!DEMO && !store && !proc && process.platform === 'win32') last = await new Promise((ok) => execFile(PS, psArgs('fans.ps1', '-Action', 'list'), { windowsHide: true, timeout: 60000 }, (e, out) => { try { const j = A.normalize(JSON.parse(out.trim().split('\n').pop())); if (j.error) why = String(j.error).slice(0, 200); ok({ ...j, fans: [].concat(j.fans || []) }); } catch { ok({ fans: [], admin: null }); } })); return view(); },
    set(id, c) { if (!ID.test(String(id)) || !view().fans.some((f) => f.id === id)) throw new Error('That fan was not found.'); own().set[id] = clean({ ...own().set[id], ...c }); savePrefs(); if (own().on) { if (proc) tell(); else start(); } return view(); },
    all(mode) { if (!MODES.includes(mode) || mode === 'fixed' || mode === 'curve') throw new Error('Unknown setting'); for (const f of view().fans) own().set[f.id] = clean({ ...own().set[f.id], mode }); savePrefs(); if (own().on) { if (proc) tell(); else start(); } return view(); },
    turn(on) { own().on = !!on; savePrefs(); why = null; if (on) start(); else stop(); return view(); },
    resume() { if (held) { held = false; why = null; } if (own().on) start(); send('fans', view()); }, stop,
    // Hands the fans back for a while. The switch stays on, so they come back by themselves.
    rest(say) { held = true; const was = !!proc; stop(); if (was) why = say; send('fans', view()); },
  };
};
Object.assign(module.exports, { curve, clean, toPlan, PRESETS });
