// Security scans, performance modes and the NVIDIA boost. Each one drives a PowerShell script in native/.
const { spawn, execFile } = require('child_process'), { dialog } = require('electron');
const A = require('./lib/analyze'), J = require('./lib/protect');
module.exports = function makeCare({ prefs, savePrefs, send, notify, win, PS, psArgs, DEMO, settings }) {
  const isWin = process.platform === 'win32', demo = DEMO ? require('./lib/demo').care : null, pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const run = (file, args, timeout = 120000) => new Promise((ok, no) => {
    if (!isWin) return no(new Error('Only available on Windows.'));
    execFile(PS, psArgs(file, ...args), { windowsHide: true, maxBuffer: 8e6, timeout }, (e, out, err) => { let j; try { j = A.normalize(JSON.parse(out.trim().split('\n').pop())); } catch { return no(new Error((err || (e && e.message) || 'Windows did not answer.').slice(0, 300))); } if (j.error) { const x = new Error(j.admin && j.error !== 'NEEDADMIN' ? 'This needs administrator access. Restart RigWingman as administrator, then try again.' : j.error.slice(0, 300)); no(x); } else ok(j); });
  });
  const pack = (o) => ['-Data', Buffer.from(JSON.stringify(o)).toString('base64')];

  // ---- Security ----
  let scan = null, last = null, stopped = false;
  // Defender refuses for a moment while it updates itself or starts up. Then the same scan works a few seconds later, so wait and ask again before giving up.
  const BUSY = /errors were encountered|0x80508023|0x800106ba|already in progress/i, defend = async (o, time, go = () => true) => {
    for (let n = 0; ; n++) { const from = Date.now(); try { return await run('guard.ps1', ['-Action', 'scan', ...pack(o)], time); } catch (e) { if (!BUSY.test(e.message)) throw e; if (n < 2 && go() && Date.now() - from < 30000) { await pause(module.exports.wait * (n + 1)); if (go()) continue; } throw new Error('Microsoft Defender could not scan right now. It may be updating or busy with another scan. Wait a minute, then try again.'); } }
  };
  const guard = {
    async status() { const s = DEMO ? structuredClone(demo.guard) : await run('guard.ps1', ['-Action', 'status']); for (const k of ['products', 'threats']) s[k] = [].concat(s[k] || []); if (s.exclusions) s.exclusions = [].concat(s.exclusions); return { ...J.judge(s), scan: scan && { kind: scan.kind, at: scan.at }, result: last }; },
    async startup() { const r = DEMO ? demo.startup : await run('guard.ps1', ['-Action', 'startup'], 180000), items = [].concat(r.items || []); return { count: items.length, odd: J.startup(items) }; },
    async scan(kind, folder) {
      if (scan) throw new Error('A scan is already running.'); let target = null;
      if (kind === 'file' || kind === 'folder') { const r = await dialog.showOpenDialog(win(), { title: 'Choose what to scan', properties: [kind === 'folder' ? 'openDirectory' : 'openFile'] }); if (r.canceled || !r.filePaths[0]) return false; target = r.filePaths[0]; }
      else if (kind === 'path') target = String(folder || ''); else if (!['quick', 'full'].includes(kind)) throw new Error('Unknown scan');
      scan = { kind, at: Date.now() }; stopped = false; send('guard', { scan });
      (async () => {
        let r; try { r = DEMO ? (await pause(1500), { threats: [], seconds: 94 }) : await defend(target ? { kind: 'file', path: target } : { kind }, 12 * 36e5, () => !stopped); } catch (e) { r = { error: e.message, threats: [] }; }
        const found = [].concat(r.threats || []); last = { at: Date.now(), kind, target, seconds: r.seconds || Math.round((Date.now() - scan.at) / 1000), found, skipped: [].concat(r.skipped || []).slice(0, 5), error: stopped ? 'You stopped this scan.' : r.error || null }; scan = null; if (!last.error && !found.length && !last.skipped.length) { prefs.cleanScans = (prefs.cleanScans || 0) + 1; savePrefs(); } send('guard', { scan: null, result: last });
        if (!last.error && (found.length || !win() || !win().isFocused())) notify(found.length ? `${found.length} threat${found.length > 1 ? 's' : ''} found` : 'Scan finished', found.length ? 'Open RigWingman to see what Windows did about it.' : 'No threats found.', 'guard');
      })();
      return true;
    },
    cancel() { if (!scan) return false; stopped = true; return DEMO ? true : run('guard.ps1', ['-Action', 'cancel']).then(() => true); },
    // Checks one file before it is used. Another antivirus may be in charge, so a scan that cannot run does not count as a threat.
    async file(p) { let r; try { r = await defend({ kind: 'file', path: p }, 180000); } catch { return false; } if ([].concat(r.threats || []).length) throw new Error('Microsoft Defender found a threat in this file, so nothing was added.'); return true; },
    update: () => (DEMO ? pause(600) : run('guard.ps1', ['-Action', 'update'], 600000)).then(() => true), remove: () => run('guard.ps1', ['-Action', 'remove'], 600000).then(() => true),
  };

  // ---- Performance modes ----
  const MODES = ['own', 'economy', 'balanced', 'performance']; let mode = 'own', autoFrom = null;
  const power = {
    async get() { if (DEMO) return { mode }; if (!isWin) return { mode: 'own' }; const s = await run('power.ps1', ['-Action', 'get']); mode = s.mode; if (mode === 'own' && prefs.ownPlan !== s.id) { prefs.ownPlan = s.id; savePrefs(); } return { mode, max: s.max }; },
    // Windows shows its own approval box for this, and only if a normal switch was refused.
    approve: (m) => new Promise((ok, no) => {
      const q = (s) => `'${String(s).replace(/'/g, "''")}'`, list = ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', `"${psArgs('power.ps1').pop()}"`, '-Action', 'set', '-Mode', m, '-All', ...(prefs.ownPlan ? ['-Back', prefs.ownPlan] : [])];
      execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; Start-Process -FilePath ${q(PS)} -ArgumentList ${list.map(q).join(',')} -Verb RunAs -WindowStyle Hidden -Wait`], { windowsHide: true, timeout: 120000 }, (e) => (e ? no(new Error('Windows did not get your approval, so nothing changed.')) : ok()));
    }),
    async set(m, quiet) {
      if (!MODES.includes(m)) throw new Error('Unknown mode'); await power.get(); if (DEMO) mode = m; else if (m !== mode) { try { mode = (await run('power.ps1', ['-Action', 'set', '-Mode', m, ...(m === 'own' && prefs.ownPlan ? ['-Back', prefs.ownPlan] : [])])).mode; } catch (e) { if (e.message !== 'NEEDADMIN' || quiet) throw e; await power.approve(m); await power.get(); if (mode !== m) throw new Error('Windows refused to change the power plan. Your workplace or school may control it.'); } }
      send('power', mode); return { mode };
    },
    async choose(m) { autoFrom = null; return power.set(m); },
    async game(on) { try { if (on) { if (!settings().autoPerf) return; await power.get(); if (mode !== 'performance') { const was = mode; await power.set('performance', true); autoFrom = was; } } else if (autoFrom) { const back = autoFrom; autoFrom = null; await power.set(back, true); } } catch (e) { console.error(e.message); } },
    async forget() { autoFrom = null; if (!DEMO) await run('power.ps1', ['-Action', 'remove']); mode = 'own'; send('power', mode); return { mode }; },
  };

  // ---- Boost ----
  let proc = null, info = null, note = prefs.boostOpen ? 'RigWingman or your PC closed suddenly while the boost was on, so it was left off. If that keeps happening, leave it off.' : null; if (prefs.boostOpen) { delete prefs.boostOpen; savePrefs(); }
  const boost = {
    async get() { if (!info) { if (DEMO) info = { ...demo.boost }; else if (!isWin) info = { card: false }; else info = await run('boost.ps1', ['-Action', 'check'], 60000).catch(() => ({ card: false })); } return { ...info, on: !!proc, note }; },
    async set(on) {
      if (!on) { const p = proc; if (!p) return boost.get(); if (DEMO) { proc = null; send('boost', { on: false }); } else await new Promise((ok) => { const t = setTimeout(() => { p.kill(); ok(); }, 8000); p.once('close', () => { clearTimeout(t); ok(); }); p.stdin.end('off\n'); }); return boost.get(); }
      if (proc) return boost.get(); note = null; if (DEMO) { proc = {}; return boost.get(); } if (!isWin) throw new Error('Only available on Windows.');
      prefs.boostOpen = true; savePrefs();
      await new Promise((ok, no) => {
        const p = proc = spawn(PS, psArgs('boost.ps1', '-Action', 'on', '-ParentPid', String(process.pid)), { windowsHide: true }); let buf = '', up = false; p.stdout.setEncoding('utf8'); p.stdin.on('error', () => {}); p.on('error', no);
        p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { let j = {}; try { j = JSON.parse(buf.slice(0, i)); } catch { /* not a full line */ } buf = buf.slice(i + 1); if (j.error) no(new Error(j.error)); else if (j.on) { up = true; info = { ...info, mhz: j.mhz, watts: j.watts }; ok(); } else if (j.on === false && j.why === 'hot') { note = 'Your graphics card reached 83°C, so the boost turned itself off.'; notify('Boost turned off', 'Your graphics card got hot, so it is back to normal speed.', 'power'); } } });
        p.on('close', () => { if (proc === p) proc = null; delete prefs.boostOpen; savePrefs(); send('boost', { on: false, note }); if (!up) no(new Error('The boost could not start on this card.')); });
      });
      return boost.get();
    },
  };
  // The boost script undoes everything by itself once RigWingman is gone.
  return { guard, power, boost, stop() { if (prefs.boostOpen) { delete prefs.boostOpen; savePrefs(); } if (proc && proc.stdin) { try { proc.stdin.end('off\n'); } catch { /* it also watches for RigWingman closing */ } } if (autoFrom && isWin && !DEMO) { try { spawn(PS, psArgs('power.ps1', '-Action', 'set', '-Mode', autoFrom, ...(prefs.ownPlan ? ['-Back', prefs.ownPlan] : [])), { windowsHide: true, detached: true, stdio: 'ignore' }).unref(); } catch { /* the plan can be changed back by hand */ } } } };
};
module.exports.wait = 6000;
