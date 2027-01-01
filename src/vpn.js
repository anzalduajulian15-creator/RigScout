// Turns a VPN on and off and reports on it. RigWingman runs no VPN of its own: it controls Cloudflare WARP or a VPN saved in Windows.
const { execFile, execFileSync, spawn } = require('child_process'), fs = require('fs'), path = require('path'), { shell } = require('electron');
const V = require('./lib/vpn'), N = require('./lib/net'), A = require('./lib/analyze');
const RASDIAL = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rasdial.exe'), CLI = V.WARP + 'warp-cli.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = function makeVpn({ prefs, savePrefs, send, get, PS, psArgs, DEMO, closeSockets }) {
  const conf = () => (prefs.vpn ||= { with: 'warp', auto: false }), win = process.platform === 'win32';
  let saved = [], state = 'off', step = null, since = null, base = null, tick = null, links = [], place = null, stats = null, pingOff = null, pingOn = null, watching = false, proc = null, looking = false, ours = false;
  const run = (exe, args, timeout = 9000) => new Promise((ok) => { const p = execFile(exe, args, { windowsHide: true, timeout, maxBuffer: 1e6 }, (e, out, err) => ok({ ok: !e, text: `${out || ''}\n${err || ''}` })); if (p.stdin) { p.stdin.on('error', () => {}); p.stdin.end(); } });
  const installed = () => DEMO || (win && fs.existsSync(CLI)), chosen = () => (conf().with === 'warp' ? 'Cloudflare WARP' : conf().with.slice(4));
  const listSaved = async () => { if (!win) return; const r = await run(PS, psArgs('vpn.ps1'), 30000); try { saved = [].concat(A.normalize(JSON.parse(r.text.trim())).saved || []); } catch { /* keep the last list */ } };
  async function check() {
    if (DEMO) return state;
    if (conf().with === 'warp') state = installed() ? V.warpStatus((await run(CLI, ['status'])).text) : 'missing';
    else { const v = saved.find((s) => 'win:' + s.name === conf().with); state = !v ? 'missing' : v.on ? 'on' : 'off'; }
    if (state === 'on') since ||= Date.now(); else { since = null; base = null; tick = null; stats = null; }
    return state;
  }
  // The nearest game region, so the number means something for games.
  const nearest = async () => { if (DEMO) return state === 'on' ? 31 : 24; const r = (await N.regions()).map((x) => x.ping).filter((v) => v != null); return r.length ? Math.min(...r) : null; };
  const whereAmI = async () => { if (DEMO) return { country: 'US', city: 'EWR', warp: state === 'on', address: state === 'on' ? '104.28.x.x' : '73.112.x.x' }; try { closeSockets(); return V.trace(await get('https://www.cloudflare.com/cdn-cgi/trace', 'text')); } catch { return null; } };
  const link = () => { const w = conf().with === 'warp'; return links.find((l) => (w ? /warp/i.test(l.name + l.about) : l.name === conf().with.slice(4))) || null; };
  const view = () => {
    const other = links.find((l) => l !== link() && !/warp/i.test(l.name + l.about)), v = state === 'on' ? V.verdict(pingOff, pingOn) : null;
    return { state, step, chosen: chosen(), with: conf().with, auto: conf().auto, warp: installed(), saved: saved.map((s) => s.name), since, place, stats, pingOff, pingOn, verdict: v, traffic: tick, other: other && state !== 'on' ? other.name : null };
  };
  const push = () => send('vpn', view()), say = (t) => { step = t; push(); };
  function count(now) {
    links = [].concat(now.links || []); const l = link() || (state !== 'on' ? links[0] : null); if (!l) { tick = null; base = null; push(); return; }
    const t = Date.now(); if (!base || base.name !== l.name || l.down < base.down) base = { name: l.name, down: l.down, up: l.up, at: t };
    const s = base.last ? Math.max(.5, (t - base.at2) / 1000) : null; tick = { down: l.down - base.down, up: l.up - base.up, downRate: s ? Math.max(0, l.down - base.last[0]) * 8 / 1e6 / s : 0, upRate: s ? Math.max(0, l.up - base.last[1]) * 8 / 1e6 / s : 0 };
    base.last = [l.down, l.up]; base.at2 = t; push();
  }
  async function loop() {
    if (looking) return; looking = true; let n = 0;
    if (!DEMO && win) { const p = proc = spawn(PS, psArgs('vpn.ps1', '-Action', 'watch', '-ParentPid', String(process.pid)), { windowsHide: true }); let buf = ''; p.stdout.setEncoding('utf8'); p.on('error', () => {}); p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { try { count(A.normalize(JSON.parse(buf.slice(0, i)))); } catch { /* half a line */ } buf = buf.slice(i + 1); } }); }
    while (watching) {
      if (DEMO && state === 'on') { tick = { down: (tick ? tick.down : 0) + 6.1e6, up: (tick ? tick.up : 0) + 4e5, downRate: 24 + 6 * Math.sin(n / 2), upRate: 1.6 }; push(); }
      if (!DEMO && !step && n % 3 === 0) { const was = state; if (conf().with !== 'warp' && n % 9 === 0) await listSaved(); await check(); if (state === 'on' && conf().with === 'warp') stats = V.warpStats((await run(CLI, ['tunnel', 'stats'])).text); if (was !== state) { place = await whereAmI(); pingOn = null; } push(); }
      n++; await wait(2000);
    }
    if (proc) { proc.kill(); proc = null; } looking = false;
  }
  async function set(on) {
    if (step) throw new Error('Still working on the last change.');
    try {
      say(on ? 'Measuring your ping without the VPN' : 'Turning off'); if (!DEMO && conf().with !== 'warp') await listSaved(); await check();
      if (state === 'missing') throw new Error(conf().with === 'warp' ? 'Install Cloudflare WARP first.' : 'That VPN is no longer saved in Windows. Pick another one.');
      if (on && state === 'setup') throw new Error('Open Cloudflare WARP once and accept its terms, then come back.');
      if (on) {
        if (state !== 'on') pingOff = await nearest(); say('Connecting');
        if (DEMO) { await wait(700); state = 'on'; since = Date.now(); }
        else {
          const r = conf().with === 'warp' ? await run(CLI, ['connect'], 15000) : await run(RASDIAL, [conf().with.slice(4)], 45000);
          for (let i = 0; i < 20 && state !== 'on'; i++) { if (conf().with !== 'warp') { await listSaved(); if (!r.ok && i > 0) break; } await check(); if (state !== 'on') await wait(1000); }
          if (state !== 'on') throw new Error(conf().with === 'warp' ? 'WARP did not connect. Some school and work networks block it. Open WARP to see why.' : 'Windows could not connect. Connect once from Windows VPN settings and save your sign-in, then try again.');
          ours = true; await wait(1500);
        }
        say('Checking the connection'); [place, pingOn] = await Promise.all([whereAmI(), nearest()]);
      } else {
        if (DEMO) { state = 'off'; since = null; tick = null; } else { if (conf().with === 'warp') await run(CLI, ['disconnect']); else { await run(RASDIAL, [conf().with.slice(4), '/disconnect'], 15000); await listSaved(); } await wait(800); await check(); if (state === 'on') throw new Error('The VPN is still on. Turn it off in its own app.'); ours = false; }
        pingOn = null; place = await whereAmI();
      }
    } finally { step = null; push(); }
    return view();
  }
  return {
    async get() { if (!DEMO) { await listSaved(); await check(); } if (!place) whereAmI().then((p) => { place = p; push(); }); return view(); },
    set, watch(yes) { watching = !!yes; if (yes) loop(); },
    async choose(c) { if (step) throw new Error('Still working on the last change.'); if (c.with !== undefined) { if (c.with !== 'warp' && !saved.some((s) => 'win:' + s.name === c.with)) throw new Error('Pick a VPN from the list.'); if (state === 'on' && c.with !== conf().with) throw new Error('Turn the VPN off before you switch.'); conf().with = c.with; pingOff = pingOn = null; } if (c.auto !== undefined) conf().auto = !!c.auto; savePrefs(); await check(); return view(); },
    openApp() { if (!installed() || DEMO) throw new Error('Cloudflare WARP is not installed.'); return shell.openPath(V.WARP + 'Cloudflare WARP.exe').then((e) => { if (e) throw new Error(e); return true; }); },
    async start() { if (!conf().auto || DEMO || !win) return; await listSaved(); if ((await check()) !== 'on') await set(true).catch((e) => send('vpn-error', e.message)); },
    // Only turns off what RigWingman turned on, and only if it was asked to manage it.
    stop() { watching = false; if (proc) proc.kill(); if (!ours || !conf().auto) return; try { if (conf().with === 'warp') execFileSync(CLI, ['disconnect'], { timeout: 5000, windowsHide: true, input: '' }); else execFileSync(RASDIAL, [conf().with.slice(4), '/disconnect'], { timeout: 8000, windowsHide: true, input: '' }); } catch { /* the VPN's own app can still turn it off */ } },
  };
};
