// Controllers, mice, keyboards, sound and Bluetooth: what is connected, how it has behaved, and the setups people save.
const { execFile } = require('child_process'), fs = require('fs'), path = require('path'), K = require('./lib/codes'), P = require('./lib/padmath'), W = require('./lib/why');
const KIND = (d) => { const c = [].concat(d.kinds || []).join(' '), n = `${d.name} ${(K.nameOf(d.hw) || {}).name || ''}`; return K.isPad(d.hw) || /controller|gamepad|dualsense|dualshock|joy-?con|8bitdo/i.test(n) ? 'Controller' : /AudioEndpoint|MEDIA/i.test(c) || /buds|headset|headphone|airpods|speaker|soundbar|earbuds|\bwh-|\bwf-/i.test(n) ? 'Sound' : /Mouse/i.test(c) || /mouse|trackball/i.test(n) ? 'Mouse' : /Keyboard/i.test(c) || /keyboard|\bkeys\b/i.test(n) ? 'Keyboard' : /phone|iphone|galaxy|pixel/i.test(n) ? 'Phone' : 'Other'; };
const str = (v, n = 90) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n), arr = (v) => (v == null ? [] : [].concat(v)), int = (v, lo, hi) => (v != null && Number.isFinite(+v) && +v >= lo && +v <= hi ? Math.round(+v) : null);
module.exports = function makeGear({ prefs, savePrefs, load, save, send, notify, PS, psArgs, DEMO, steamRoot, contacts }) {
  const demo = DEMO ? require('./lib/demo').gear : null, mem = () => (prefs.gear ||= { pads: [], desks: [], first: null }); let last = null, busy = null, open = false, timer = null, soon = null, micUntil = 0, log = DEMO ? demo.log : load('devices.json', { known: {}, log: [] });
  const run = (script, action, data, ms = 60000) => new Promise((ok, no) => { if (process.platform !== 'win32') return no(new Error('Only available on Windows.')); execFile(PS, psArgs(script, '-Action', action, ...(data ? ['-Data', Buffer.from(JSON.stringify(data)).toString('base64')] : [])), { windowsHide: true, maxBuffer: 8e6, timeout: ms }, (e, out) => { const code = e ? (typeof e.code === 'number' ? e.code : 20) : 0; ok({ code, out: String(out || '').trim() }); }); });
  // Asks Windows for approval first. The script and the words after it come from a fixed list.
  const asAdmin = (script, action, data) => new Promise((ok, no) => {
    if (process.platform !== 'win32') return no(new Error('Only available on Windows.')); const q = (s) => `'${String(s).replace(/'/g, "''")}'`, l = psArgs(script, '-Action', action, ...(data ? ['-Data', Buffer.from(JSON.stringify(data)).toString('base64')] : [])).map((x) => (/\s/.test(x) ? `"${x}"` : x));
    execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; try { $p = Start-Process -FilePath ${q(PS)} -ArgumentList ${l.map(q).join(',')} -Verb RunAs -WindowStyle Hidden -Wait -PassThru } catch { exit 99 }; exit $p.ExitCode`], { windowsHide: true, timeout: 180000 }, (e) => { const c = e ? (typeof e.code === 'number' ? e.code : 20) : 0; if (c === 99) no(new Error('Windows did not get your approval, so nothing changed.')); else ok({ code: c }); });
  });
  const json = (r, what) => { try { return JSON.parse(r.out); } catch { throw new Error(`Windows did not describe ${what}. Try again in a moment.`); } };

  // ---- What is connected ----
  function note(list) {
    const now = Date.now(), first = !Object.keys(log.known).length;
    for (const d of list) {
      const k = (log.known[d.id] ||= { first: now, on: null, drops: [], batt: [] }); k.name = d.name; k.kind = d.kind;
      if (k.on !== null && k.on !== d.on) { log.log.unshift({ at: now, id: d.id, name: d.name, on: d.on }); if (!d.on) k.left = now; else if (k.left && now - k.left < 10 * 6e4) k.drops = [now, ...k.drops].slice(0, 50); } else if (k.on === null && !first) log.log.unshift({ at: now, id: d.id, name: d.name, on: d.on, isNew: true });
      if (d.on) k.last = now; k.on = d.on;
      if (d.battery != null && d.on) { const b = k.batt[0]; if (!b || b.v !== d.battery) k.batt = [{ at: now, v: d.battery }, ...k.batt].slice(0, 60); if (d.battery <= 15 && !k.low) { k.low = true; notify(`${d.name} is at ${d.battery}%`, 'Charge it soon so it does not drop out of your game.', 'devices'); } if (d.battery > 30) k.low = false; }
    }
    const ids = new Set(list.map((d) => d.id)); for (const id of Object.keys(log.known)) if (!ids.has(id) && now - (log.known[id].last || log.known[id].first) > 180 * 864e5) delete log.known[id]; log.log = log.log.slice(0, 200); save('devices.json', log);
  }
  // Hours of battery left, from how fast it has fallen since the last charge.
  function lasts(k) { const run2 = []; for (const b of k.batt) { if (run2.length && b.v < run2[run2.length - 1].v) break; run2.push(b); } if (run2.length < 3) return null; const a = run2[0], z = run2[run2.length - 1], used = z.v - a.v, hrs = (a.at - z.at) / 36e5; if (used < 5 || hrs < .3 || hrs > 72) return null; return Math.round((a.v / used) * hrs); }
  function shape(r) {
    const bt = arr(r.bluetooth).map((d) => { const real = K.nameOf(d.hw), x = { id: str(d.id, 20), name: str(d.name) || (real && real.name) || 'Bluetooth device', on: d.on === true, battery: int(d.battery, 0, 100), seen: Date.parse(d.seen) || null, maker: real ? real.maker : null, hw: str(d.hw, 60), kinds: arr(d.kinds) }; x.kind = KIND(x); return x; }).filter((d) => d.id);
    const bad = arr(r.bad).map((d) => { const real = K.nameOf(d.hw), n = str(d.name); return { id: str(d.id, 300), name: real && real.name && (!n || /^unknown|usb device|^pci |controller$/i.test(n)) ? real.name : n || (real && real.name) || 'Unknown device', maker: real ? real.maker : null, cls: str(d.class, 30), ...(K.problem(int(d.code, 1, 99)) || { code: null, why: 'It has a problem', steps: [] }), off: +d.code === 22 }; }).slice(0, 40);
    const seen = new Set(), devices = arr(r.devices).map((d) => { const real = K.nameOf(d.hw), n = str(d.name); return { name: real && real.name && /^(hid|usb)|compliant|^xbox .*controller for windows$/i.test(n) ? real.name : n, maker: real ? real.maker : null, kind: d.class === 'AudioEndpoint' ? (d.mic ? 'Microphone' : 'Speakers') : d.class === 'Camera' || d.class === 'Image' ? 'Camera' : K.isPad(d.hw) ? 'Controller' : d.class === 'Mouse' ? 'Mouse' : d.class === 'Keyboard' ? 'Keyboard' : null }; }).filter((d) => d.kind && !seen.has(d.kind + d.name) && seen.add(d.kind + d.name));
    const radio = arr(r.radios).find((x) => /bluetooth/i.test(x.kind)), a = r.adapter; let trouble = null;
    if (!a && !radio) trouble = bt.length ? null : { title: 'This PC has no Bluetooth', why: 'Windows sees no Bluetooth part in it.', steps: ['A USB Bluetooth adapter costs about $15 and works right away.', 'If your PC should have it, install the Bluetooth driver from your PC or motherboard maker.'] };
    else if (a && +a.code) { const p = K.problem(+a.code); trouble = { title: 'Your Bluetooth part has a fault', why: `${p.why} (code ${p.code}).`, steps: p.steps }; } else if (radio && !/on/i.test(radio.state)) trouble = { title: 'Bluetooth is switched off', why: 'Nothing wireless can connect until it is on.', steps: [], fix: 'radio', label: 'Turn Bluetooth on' }; else if (r.service && !/running/i.test(r.service)) trouble = { title: 'The Bluetooth service has stopped', why: 'Windows needs it to talk to your devices.', steps: [], fix: 'service', label: 'Start it' };
    return { at: Date.now(), bluetooth: bt, bad, devices, trouble };
  }
  const view = () => last && { ...last, bluetooth: last.bluetooth.map((d) => { const k = log.known[d.id] || { drops: [], batt: [] }, week = k.drops.filter((t) => Date.now() - t < 7 * 864e5).length; return { id: d.id, name: d.name, kind: d.kind, maker: d.maker, on: d.on, battery: d.battery, last: d.on ? Date.now() : Math.max(d.seen || 0, k.last || 0) || null, drops: week, left: d.on ? lasts(k) : null, chart: k.batt.slice(0, 24).map((b) => b.v).reverse(), advice: advise(d, week) }; }).sort((a, b) => b.on - a.on || a.name.localeCompare(b.name)), log: log.log.slice(0, 40) };
  function advise(d, drops) {
    if (drops >= 3) return { title: `It dropped out ${drops} times this week`, steps: [d.battery != null && d.battery < 25 ? `Charge it first. It is at ${d.battery}%.` : 'Keep it within two meters of the PC, with nothing metal in between.', 'If your PC has Wi-Fi antennas, screw them on. Bluetooth shares them.', 'Move USB 3 drives and hubs away from the Bluetooth adapter. They make noise on the same frequency.', 'Connect your PC to 5 GHz Wi-Fi, because 2.4 GHz gets in the way.', d.kind === 'Controller' ? 'Use a USB cable for matches that matter.' : 'If it goes on, remove it in Bluetooth settings and pair it again.'] }; return null;
  }
  async function look() { if (busy) return busy; busy = (async () => { const raw = DEMO ? demo.raw : json(await run('devices.ps1', 'list'), 'your devices'); last = shape(raw); if (!DEMO) note(last.bluetooth); send('gear', view()); return view(); })().finally(() => { busy = null; }); return busy; }
  const quiet = () => look().catch(() => {}), again = () => { clearInterval(timer); if (DEMO || prefs.noTrack) return; timer = setInterval(quiet, open ? 10000 : 5 * 6e4); if (timer.unref) timer.unref(); };

  // ---- Mouse and keyboard settings in Windows ----
  const FIELD = { speed: [1, 20], lines: [1, 20], double: [200, 900], repeat: [0, 31], delay: [0, 3], mic: [0, 100] }; let demoIn = demo && { ...demo.input };
  const pick = (x) => { const o = {}; for (const [k, [a, b]] of Object.entries(FIELD)) if (x[k] != null) { const v = int(x[k], a, b); if (v == null) throw new Error('That value is out of range.'); o[k] = v; } for (const k of ['accel', 'swap', 'sticky']) if (typeof x[k] === 'boolean') o[k] = x[k]; return o; };
  async function input() { if (DEMO) return { ...demoIn, first: true }; const r = json(await run('devices.ps1', 'input'), 'your mouse and keyboard'); if (!mem().first) { mem().first = pick({ ...r, mic: r.mic ? r.mic.level : null }); savePrefs(); } return { ...r, first: true }; }
  async function setInput(x) { const v = pick(x); if (!Object.keys(v).length) throw new Error('Nothing to change.'); if (DEMO) { demoIn = { ...demoIn, ...v, mic: v.mic == null ? demoIn.mic : { level: v.mic, muted: false } }; return input(); } if (!mem().first) await input(); const r = await run('devices.ps1', 'setinput', v); if (r.code) throw new Error('Windows did not accept that setting.'); return input(); }

  // ---- Saved setups ----
  const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), templates = () => { const r = steamRoot(); return r ? path.join(r, 'controller_base', 'templates') : null; };
  const pads = () => ({ list: mem().pads.map((p) => ({ ...p, there: !!(p.file && templates() && fs.existsSync(path.join(templates(), p.file))) })), steam: DEMO || !!(steamRoot() && fs.existsSync(steamRoot())), desks: mem().desks });
  const mine = (f) => /^controller_[a-z0-9_]+_rigscout_[a-z0-9_]{1,30}\.vdf$/.test(f), drop = (f) => { try { if (f && mine(f) && templates()) fs.unlinkSync(path.join(templates(), f)); } catch { /* already gone */ } };
  function padSave(x) { const p = P.tidy(x), old = mem().pads.find((q) => q.id === x.id); if (!old && mem().pads.length >= 40) throw new Error('You have 40 setups. Delete one first.'); const n = { ...p, id: old ? old.id : uid(), file: old ? old.file : null, at: Date.now() }; mem().pads = old ? mem().pads.map((q) => (q === old ? n : q)) : [...mem().pads, n]; savePrefs(); return { ...pads(), id: n.id }; }
  function padApply(id) {
    const p = mem().pads.find((q) => q.id === id); if (!p) throw new Error('That setup was not found.');
    if (p.for === 'rig') { prefs.padUse = p.id; savePrefs(); return { ...pads(), use: p, say: 'RigWingman now uses this setup.' }; } if (p.for !== 'steam') return { ...pads(), guide: P.guide(p) };
    if (DEMO) return { ...pads(), steamSteps: true }; const dir = templates(); if (!dir || !fs.existsSync(steamRoot())) throw new Error('Steam was not found on this PC. Install it, press Scan again, and come back.');
    const f = P.steamName(p); if (!mine(f)) throw new Error('Give the setup a name with letters or numbers.'); if (mem().pads.some((q) => q !== p && q.file === f)) throw new Error('Another setup has this name. Rename one of them.');
    try { fs.mkdirSync(dir, { recursive: true }); const to = path.join(dir, f), tmp = to + '.tmp'; fs.writeFileSync(tmp, P.steam(p, f)); fs.renameSync(tmp, to); } catch { throw new Error('Windows did not let RigWingman write to the Steam folder. Close Steam and try again.'); }
    if (p.file && p.file !== f) drop(p.file); p.file = f; savePrefs(); return { ...pads(), steamSteps: true };
  }
  const api = {
    list: () => (last ? (quiet(), view()) : look()), look, watch(on) { open = !!on; again(); if (open) quiet(); return true; }, poke() { clearTimeout(soon); soon = setTimeout(quiet, 1500); return true; },
    tracking(on) { if (on !== undefined) { prefs.noTrack = !on; savePrefs(); again(); } return !prefs.noTrack; }, clearLog() { log = { known: {}, log: [] }; if (!DEMO) save('devices.json', log); if (last) { last = { ...last }; send('gear', view()); } return view(); },
    async fix(what, id) {
      if (DEMO) return { good: true, text: 'Done.' }; let r; if (what === 'radio') r = await run('devices.ps1', 'radio', { kind: 'Bluetooth' }); else if (what === 'service') r = await asAdmin('devices.ps1', 'bluetooth'); else if (what === 'enable') { const d = last && last.bad.find((x) => x.id === id && x.off); if (!d) throw new Error('That device was not found.'); r = await asAdmin('devices.ps1', 'enable', { id: d.id }); } else throw new Error('Unknown fix');
      await quiet(); return { good: r.code === 10, text: r.code === 10 ? 'Fixed. Give it a few seconds.' : 'Windows could not do it. Follow the steps instead.' };
    },
    input, setInput, pads, padSave, padApply, padDel(id) { const p = mem().pads.find((q) => q.id === id); if (p) { drop(p.file); mem().pads = mem().pads.filter((q) => q !== p); if (prefs.padUse === id) delete prefs.padUse; savePrefs(); } return pads(); }, padUse: () => mem().pads.find((p) => p.id === prefs.padUse) || null, padStop() { delete prefs.padUse; savePrefs(); return pads(); },
    async deskSave(name, set) { const n = str(name, 40).replace(/[^\p{L}\p{N} _.'()-]/gu, '') || 'My desk', v = pick(set || {}); if (mem().desks.length >= 40) throw new Error('You have 40 setups. Delete one first.'); mem().desks = [...mem().desks, { id: uid(), name: n, set: v }]; savePrefs(); return pads(); },
    deskDel(id) { mem().desks = mem().desks.filter((d) => d.id !== id); savePrefs(); return pads(); }, async deskApply(id) { const d = id === 'first' ? { set: DEMO ? demo.input : mem().first } : mem().desks.find((x) => x.id === id); if (!d || !d.set) throw new Error('That setup was not found.'); return setInput({ ...d.set, mic: typeof d.set.mic === 'object' && d.set.mic ? d.set.mic.level : d.set.mic }); },
    // The microphone can only be heard while its test is open, and only by RigWingman's own page.
    mic(on) { micUntil = on ? Date.now() + 15 * 6e4 : 0; return true; }, micOpen: () => Date.now() < micUntil,
    async why() { if (DEMO) return W.why(demo.why()); for (const u of ['https://1.1.1.1/', 'https://8.8.8.8/', 'https://9.9.9.9/', 'https://www.msftconnecttest.com/']) contacts.note(u, 'Finding out why the internet fails'); return W.why(json(await run('why.ps1', 'look', null, 90000), 'your network')); },
    async whyFix(id) { if (!Object.hasOwn(W.FIX, id)) throw new Error('Unknown fix'); if (DEMO) { demo.fixed = true; return { good: true, text: 'Done. Checking again.' }; } const r = id === 'wifi' ? await run('devices.ps1', 'radio', { kind: 'WiFi' }) : W.FIX[id][1] ? await asAdmin('why.ps1', id) : await run('why.ps1', id, null, 90000); return { good: r.code === 10, text: r.code === 10 ? 'Done. Checking again.' : 'That did not fix it. Follow the steps instead.' }; },
    code: (t) => K.lookup(t).slice(0, 4), start() { if (!DEMO && process.platform === 'win32') setTimeout(quiet, 30000).unref(); again(); }, stop() { clearInterval(timer); }, note, view, shape, lasts, setLog(v) { log = v; },
  };
  return api;
};
