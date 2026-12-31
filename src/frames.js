// Live frame rate from Intel's PresentMon. It listens to reports Windows already makes about frames.
// It never opens, changes or injects anything into a game.
const { spawn, execFile } = require('child_process'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const F = require('./lib/frames');
const HASH = '809c339627136cb618b1c702a330045614d90bed42a9a4c74f0d817d8142845a';
module.exports = function makeFrames({ NATIVE, PS, psArgs, DEMO, send, settings }) {
  const isWin = process.platform === 'win32', exe = path.join(NATIVE, 'PresentMon.exe'); let proc = null, all = null, tick = null, state = 'idle', now = null, good = null;
  const real = () => { if (good == null) { try { good = crypto.createHash('sha256').update(fs.readFileSync(exe)).digest('hex') === HASH; } catch { good = false; } } return good; };
  function stop() { const p = proc, a = all; proc = null; all = null; now = null; clearInterval(tick); if (p) p.kill(); if (state === 'on') state = 'idle'; send('fps', null); const s = a && a.get(); return s && s.secs > 30 ? { fps: Math.round(s.fps), low: Math.round(s.low), gpuBusy: s.gpuBusy } : null; }
  function start(pid, light = false, again = false) {
    if (!isWin || DEMO || settings().fps === false || !(pid > 4)) return; if (proc) { const p = proc; proc = null; p.kill(); clearInterval(tick); }
    if (!real()) { state = 'broken'; return; }
    const read = F.reader(); all ||= F.tally(); let sec = F.tally(), buf = '', err = '', quiet = 0, seen = false;
    const p = proc = spawn(exe, F.args(pid, light), { windowsHide: true });
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.on('error', () => { if (proc === p) state = 'broken'; });
    p.stderr.on('data', (d) => { if (err.length < 2000) err += d; });
    p.stdout.on('data', (d) => { if (proc !== p) return; buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const f = read(buf.slice(0, i)); buf = buf.slice(i + 1); if (f) { state = 'on'; seen = true; sec.add(f); all.add(f); } } if (buf.length > 1e5) buf = ''; });
    p.on('close', () => { if (proc !== p) return; proc = null; clearInterval(tick); now = null; send('fps', null); if (/access.{0,3}denied|administrator|privilege|performance log/i.test(err)) { state = 'locked'; send('fps-state', state); } });
    tick = setInterval(() => { const next = F.nextMode({ light, again, seen, quiet: ++quiet }); if (next) return start(pid, next.light, next.again); const s = sec.get(), t = all && all.get(); sec = F.tally(); now = s ? { fps: s.fps, low: t ? t.low : s.low, avg: t ? t.fps : s.fps, gpuBusy: s.gpuBusy } : null; send('fps', now); }, 1000);
  }
  const ask = (what, up) => new Promise((ok, no) => {
    const args = psArgs('fps.ps1', '-Action', what); if (!up) return execFile(PS, args, { windowsHide: true, timeout: 30000 }, (e, out) => { try { ok(JSON.parse(out.trim().split('\n').pop())); } catch { no(new Error('Windows did not answer.')); } });
    const q = (s) => `'${String(s).replace(/'/g, "''")}'`, list = args.map((x) => (/[\s]/.test(x) ? `"${x}"` : x)).concat('-Sid', up);
    execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; $p = Start-Process -FilePath ${q(PS)} -ArgumentList ${list.map(q).join(',')} -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode`], { windowsHide: true, timeout: 120000 }, (e) => (e ? no(new Error('Windows did not get your approval, so nothing changed.')) : ok()));
  });
  return {
    start, stop, now: () => now,
    async status() { if (DEMO) return { state: 'on', allowed: true, now: { fps: 143, low: 97, avg: 138, gpuBusy: 96 } }; if (!isWin) return { state: 'off' }; if (!real()) return { state: 'broken' }; const a = await ask('check'); return { state: a.now ? (state === 'locked' ? 'idle' : state) : a.member ? 'signout' : 'locked', admin: a.admin, member: a.member, now }; },
    async allow(yes) { if (DEMO || !isWin) return true; const a = await ask('check'); if (!/^S-1-[\d-]{5,180}$/.test(a.sid)) throw new Error('Windows did not say which account this is.'); await ask(yes ? 'allow' : 'remove', a.sid); return true; },
  };
};
