// This PC on its owner's profile, to look at from a phone. Off until the owner turns it on. Only the owner can see it, and friends never can.
// The phone may ask for four things and nothing else, and only if that is switched on too.
const C = require('crypto'), path = require('path'), { execFile } = require('child_process');
// Always the program in Windows' own folder, by its full address. A file with the same name somewhere else is never started.
const sys = (...p) => path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', ...p);
const SAY = { lock: 'The screen is locked.', sleep: 'Going to sleep now.', saves: 'Your game saves were copied to your folder.', scan: 'A quick virus scan is running.' };
module.exports = ({ line, prefs, savePrefs, look, name = () => 'My PC', call, made = () => {}, send = () => {}, DEMO, run = (f, a) => new Promise((ok, no) => execFile(f, a, { windowsHide: true, timeout: 20000 }, (e) => (e ? no(e) : ok()))) }) => {
  const P = () => (prefs.mypc ||= { on: false, control: false, games: false }); let last = 0, err = null, busy = false; const id = () => { if (!P().id) { P().id = C.randomUUID(); savePrefs(); } return P().id; };
  const DO = {
    lock: () => run(sys('rundll32.exe'), ['user32.dll,LockWorkStation']), saves: async () => { const v = await call('saves'); if (!v || !v.to) throw new Error('Pick a folder for your game saves in RigWingman first.'); await call('saves-copy', null); }, scan: () => call('guard-scan', 'quick'),
    sleep: () => { setTimeout(() => run(sys('WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState(0, $false, $false)']).catch(() => {}), 4000); },
  };
  const view = () => (DEMO ? { on: true, control: true, games: true, name: 'GAMING-PC', error: null, signed: true } : { on: !!P().on, control: !!P().control, games: !!P().games, name: name(), error: err, signed: !!line.id() });
  async function orders() { if (!P().control) return; for (const o of (await line.rpc('pc_take', { p_id: id() })) || []) { let t; if (!Object.hasOwn(DO, o.what)) continue; try { await DO[o.what](); t = SAY[o.what]; made(`From your phone: ${{ lock: 'locked the screen', sleep: 'sent the PC to sleep', saves: 'copied your game saves to your folder', scan: 'started a virus scan' }[o.what]}`, { note: 'You asked for this from your phone or the website.' }); } catch (e) { t = String(e.message).slice(0, 180); } await line.rpc('pc_answer', { p_ask: o.id, p_text: t }).catch(() => {}); } }
  async function beat(force) {
    if (DEMO || !P().on || !line.id() || busy) return; busy = true; try { const every = P().control ? 3e4 : 12e4; if (force || Date.now() - last > every - 2000) { await line.rpc('pc_beat', { p_id: id(), p_name: name(), p_info: await look(), p_control: !!P().control }); last = Date.now(); err = null; } await orders(); } catch (e) { err = e.message === 'FULL' ? 'You have five PCs on your profile already. Remove one on the website first.' : /does not exist|schema cache|404|went wrong/i.test(e.message) ? 'This opens soon.' : e.message; } finally { busy = false; }
  }
  return { view, beat, async set(x) { if (DEMO) return view(); if (x.on !== undefined) P().on = !!x.on; if (x.control !== undefined) P().control = !!x.control; if (x.games !== undefined) P().games = !!x.games; if (!P().on) P().control = P().games = false; savePrefs(); err = null; if (!P().on) { if (line.id()) await line.rpc('pc_forget', { p_id: id() }).catch(() => {}); } else { if (!line.id()) throw new Error('Sign in first. Your PC is tied to your profile.'); await beat(true); } send('mypc', view()); return view(); } };
};
