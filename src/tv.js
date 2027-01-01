'use strict';
// TV mode. When a TV is plugged in, RigWingman offers to fill it. Before a game starts it sets the screen the way you like,
// and puts everything back when the game closes, when you leave, when the TV is unplugged, and when RigWingman quits.
const { screen, powerSaveBlocker } = require('electron'), { execFile, execFileSync } = require('child_process'), { isTv, sizeFor, zoomFor, RES } = require('./lib/tvpick');
module.exports = function makeTv({ prefs, savePrefs, win, send, notify, show, PS, psArgs, DEMO }) {
  const isWin = process.platform === 'win32' && !DEMO, cf = () => ({ ask: 'ask', res: 'keep', only: false, ...(prefs.tv || {}) });
  let on = null, before = null, held = false, timer = null, wait = null, awake = null, last = null; const seen = new Set();
  const run = (...a) => new Promise((ok) => { if (!isWin) return ok({ screens: [], sizes: [], now: [0, 0, 0] }); execFile(PS, psArgs('display.ps1', ...a.map(String)), { windowsHide: true, timeout: 25000 }, (e, out) => { try { const r = JSON.parse(String(out).trim().split('\n').pop()); ok(r); } catch { ok({ error: 'Windows did not answer about your screens.' }); } }); return undefined; });
  const state = () => ({ ...cf(), on: !!on, held, name: on && on.name });
  async function plugged(d) {
    const c = cf(); if (c.ask === 'never' || on) return; await new Promise((r) => { setTimeout(r, 2500); }); const r = await run('-Action', 'list'); if (r.error) return; last = r; const tvs = [].concat(r.screens || []).filter(isTv); if (!tvs.length) return;
    const t = tvs.find((x) => x.name && d.label && (x.name === d.label || d.label.includes(x.name))) || (d.label ? null : tvs[0]); if (!t) return; const name = t.name || 'Your TV';
    if (c.ask === 'always') { enter(d.id, name); return; } const w = win(); if (w && !w.isVisible()) notify(`${name} is connected`, 'Open RigWingman on it in TV mode?'); send('tv', { found: true, id: d.id, name });
  }
  function enter(id, name) {
    const w = win(); if (!w) return state(); const all = screen.getAllDisplays(), d = all.find((x) => x.id === id) || screen.getDisplayMatching(w.getBounds()); show();
    if (!on) before = { bounds: w.getNormalBounds(), max: w.isMaximized() }; if (w.isFullScreen()) w.setFullScreen(false); if (w.isMaximized()) w.unmaximize(); w.setBounds(d.workArea); w.setFullScreen(true); w.webContents.setZoomFactor(zoomFor(d.size.height));
    on = { id: d.id, name: name || d.label || 'this screen' }; if (awake == null) { try { awake = powerSaveBlocker.start('prevent-display-sleep'); } catch { /* the screen may dim */ } } send('tv', state()); return state();
  }
  async function leave() { if (awake != null) { powerSaveBlocker.stop(awake); awake = null; } await reset(); const w = win(); on = null; if (w) { w.setFullScreen(false); w.webContents.setZoomFactor(1); if (before) { const b = before.bounds, fits = screen.getAllDisplays().some((d) => b.x < d.bounds.x + d.bounds.width - 80 && b.x + b.width > d.bounds.x + 80 && b.y >= d.bounds.y - 20 && b.y < d.bounds.y + d.bounds.height - 80); if (fits) w.setBounds(b); else w.center(); if (before.max) w.maximize(); } } before = null; send('tv', state()); return state(); }
  // Runs just before RigWingman starts a game in TV mode.
  async function ready() {
    if (!on || held) return; const c = cf(); if (c.res === 'keep' && !c.only) return; const r = await run('-Action', 'list'); if (r.error) return; const many = [].concat(r.screens || []).length > 1, solo = c.only && many && r.show !== 'external', size = solo ? null : sizeFor(c.res, r.sizes); if (!solo && !size) return;
    // Written down first, so a crash cannot leave your screens changed: the next start puts them back.
    prefs.tvHeld = r.show || 'extend'; savePrefs(); held = true;
    if (solo) { await run('-Action', 'set', '-Show', 'external'); if (c.res !== 'keep') { const n = await run('-Action', 'list'), s = sizeFor(c.res, n.sizes); if (s) await run('-Action', 'set', '-W', s[0], '-H', s[1]); } } else await run('-Action', 'set', '-W', size[0], '-H', size[1]);
    clearTimeout(wait); wait = setTimeout(() => { reset().then(() => send('tv', state())); }, 3 * 6e4); wait.unref?.();
  }
  async function reset() { clearTimeout(wait); if (!held && !prefs.tvHeld) return; const t = prefs.tvHeld; held = false; delete prefs.tvHeld; savePrefs(); await run('-Action', 'reset', ...(['extend', 'clone', 'internal', 'external'].includes(t) ? ['-Show', t] : [])); }
  return {
    state, enter: (id, name) => enter(id, name), leave, ready,
    set(c) { const o = (prefs.tv ||= {}); if (['ask', 'always', 'never'].includes(c.ask)) o.ask = c.ask; if (RES.includes(c.res)) o.res = c.res; if (c.only !== undefined) o.only = !!c.only; savePrefs(); return state(); },
    // Called when any game starts or closes.
    game(yes) { if (yes) { clearTimeout(wait); return; } if (!on) { if (held) reset(); return; } clearTimeout(timer); timer = setTimeout(async () => { await reset(); const w = win(); if (w && on) { enter(on.id, on.name); w.focus(); send('tv', { ...state(), back: true }); } }, 1500); },
    start() { if (prefs.tvHeld) reset(); for (const d of screen.getAllDisplays()) seen.add(d.id); screen.on('display-added', (_e, d) => { if (seen.has(d.id)) seen.delete(d.id); if (!held) plugged(d).catch(() => {}); }); screen.on('display-removed', (_e, d) => { if (on && on.id === d.id && !held) leave().catch(() => {}); }); },
    // Quitting cannot wait, so this one runs straight away.
    stop() { if (!prefs.tvHeld || !isWin) return; const t = prefs.tvHeld; delete prefs.tvHeld; savePrefs(); try { execFileSync(PS, psArgs('display.ps1', '-Action', 'reset', '-Show', ['extend', 'clone', 'internal', 'external'].includes(t) ? t : 'extend'), { windowsHide: true, timeout: 15000, stdio: 'ignore' }); } catch { prefs.tvHeld = t; savePrefs(); } },
  };
};
