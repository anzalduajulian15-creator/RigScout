// Competition mode. While a game with an anti-cheat runs, RigWingman puts down the one tool that could be mistaken for trouble: the driver behind fan control and processor temperature.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process'), R = require('./lib/rivals');
module.exports = function makeRivals({ PS, psArgs, DEMO, on, fans, sensors, send }) {
  let seen = DEMO ? require('./lib/demo').rivals : null, at = 0, now = null, early = null;
  const look = () => new Promise((ok) => { if (DEMO || (seen && Date.now() - at < 6e4)) return ok(seen); if (process.platform !== 'win32') return ok(seen = R.clean(null)); execFile(PS, psArgs('rivals.ps1'), { windowsHide: true, timeout: 30000 }, (_e, out) => { try { seen = R.clean(JSON.parse(out.trim().split('\n').pop())); at = Date.now(); } catch { seen ||= R.clean(null); } ok(seen); }); });
  const list = (dir) => { try { const d = /\.exe$/i.test(dir) ? path.dirname(dir) : dir; return fs.readdirSync(d).slice(0, 2000); } catch { return []; } };
  const view = () => ({ on: on(), ...(seen || R.clean(null)), clash: R.clash(seen), now, list: (seen ? seen.here : []).map((k) => ({ id: k, ...R.KINDS[k] })) });
  const back = () => { clearTimeout(early); early = null; if (!now) return; now = null; sensors(false); fans().resume(); send('rivals', view()); };
  // Without that driver there is nothing to put down, so nothing happens.
  async function step(g, soon) {
    if (!on() || !g || now) return false; const k = R.kindOf(g.name, g.dir ? list(g.dir) : []); if (!k) return false; const s = await look(); if (!s.pawn || now) return false;
    now = { kind: k, name: R.KINDS[k].name, game: g.name }; fans().rest(`Your PC runs its own fans while ${g.name} is open, because that game has an anti-cheat. Your settings come back afterwards.`); sensors(true); send('rivals', view());
    // If the game never starts, everything comes back by itself.
    if (soon) early = setTimeout(back, 3 * 6e4); return true;
  }
  return { look: async () => { await look(); return view(); }, view, before: (g) => step(g, true), begin: async (g) => { clearTimeout(early); early = null; return step(g); }, end: back };
};
