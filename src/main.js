const { app, BrowserWindow, ipcMain, shell, net: webNet, safeStorage, Menu, clipboard, ClipboardItem, globalShortcut, dialog, protocol, session: webSession } = require('electron');
const { spawn, execFile } = require('child_process');
// Before anything else: ask Windows where it lives, and make sure that what we open never inherits administrator rights.
if (process.platform === 'win32') { const root = require('./lib/root').fix() || process.env.SystemRoot || 'C:\\Windows', O9 = require('./outside'); O9.guard(shell, { root, admin: O9.elevated(root) }); }
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const A = require('./lib/analyze'), { summarize } = require('./lib/sensors'), O = require('./lib/online');
const GAMES = require('./data/games'), P = require('./lib/plan'), R = require('./lib/report'), B = require('./lib/bench'), N = require('./lib/net'), { judge } = require('./lib/netjudge'), { score } = require('./lib/score'), { everyPart } = require('./lib/parts'), T = require('./lib/tuner'), { check: driverCheck } = require('./lib/driver'), { explain: explainCrashes } = require('./lib/crashes'), { sameGame } = require('./lib/library'), { isId } = require('./lib/xbox');
// The app was called RigScout before 7.1. Its settings, sign-in and pictures stay in the same folder, so nobody loses anything.
const LATER = require('./lib/later');
app.setPath('userData', path.join(app.getPath('appData'), 'RigScout'));
const REPO = 'anzalduajulian15-creator/RigScout', SITE = 'rigwingman.com';

const { linkAllowed, readCapped, supportLink } = require('./lib/guard'), S = require('./lib/symptoms');
// Every request goes through here, so the Security page can list who RigWingman talked to.
const contacts = require('./lib/contacts').makeContacts(), net = { fetch: (u, o) => { contacts.note(typeof u === 'string' ? u : u.url || u.href); return webNet.fetch(u, o); } };
const SELF_TEST = process.argv.includes('--self-test');
const DEMO = process.argv.includes('--demo');
const NATIVE = app.isPackaged ? path.join(process.resourcesPath, 'native') : path.join(__dirname, '..', 'native');
const PS = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const psArgs = (file, ...rest) => ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(NATIVE, file), ...rest];
let win, rig = null, live = null, sensorProc = null, sensorError = null, session = null, quitting = false, feed = null;
const file = (n) => path.join(app.getPath('userData'), n);
const load = (n, d) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return d; } };
// Write beside the old file, then swap, so a crash cannot leave half a file and a planted link is replaced instead of followed.
const save = (n, v) => { try { const tmp = file(n) + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v), { flag: 'w' }); fs.renameSync(tmp, file(n)); } catch (e) { console.error(e.message); } };
// Some news is also care for the PC, and care moves the season along.
const caring = (ch, v) => { if (!prizes || !v) return; if (ch === 'guard' && v.result && !v.result.error && !v.result.found.length && !v.result.skipped.length) prizes.cared('clean'); else if (ch === 'updates' && v.found && !v.found.error && !v.found.windows.length) prizes.cared('fresh'); else if (ch === 'saved') prizes.cared('saves'); };
const send = (ch, v) => { caring(ch, v); if (win && !win.isDestroyed()) win.webContents.send(ch, v); };
let thunder = null, fans = null, charts = null, mods = null, lib = null, vpn = null, care = null, friends = null, talk = null, journey = null, disc = null, services = null;
let steamCache = {}, prefs = {}, history = [], sh = null, lastRaw = null, testing = false, frames = null, repair = null, clips = null, gear = null, shop, ages = null, looks = null, player = null, stream = null, tv = null, updates = null, saves = null, prizes = null, homes = null;
const win0 = [];
const extremes = new Map(), savePrefs = () => save('prefs.json', prefs);

// Errors become short notes on this PC. They leave it only if the person says yes.
let slips = null; const slip = (where, e) => { console.error(where, (e && e.message) || e); try { if (slips) slips.add(where, e); } catch { /* a note is never worth a second error */ } };
process.on('uncaughtException', (e) => slip('main', e)); process.on('unhandledRejection', (e) => slip('main', e));
app.on('child-process-gone', (_e, d) => { if (!['clean-exit', 'killed'].includes(d.reason)) slip('process ' + d.type, `${d.type} ended: ${d.reason}`); });
// Game pictures reach the window through this, so it never handles file paths.
protocol.registerSchemesAsPrivileged([{ scheme: 'rigart', privileges: { standard: true, secure: true } }, { scheme: 'rigclip', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: false } }]);

// Redrawing only part of a picture tile lost pieces of the menu on a laptop with Intel graphics, so a tile is always drawn whole.
app.commandLine.appendSwitch('disable-partial-raster');
// Programs are never looked for in the current folder, neither by RigWingman nor by anything it starts.
process.env.NoDefaultCurrentDirectoryInExePath = '1';

// A debugging port would let any other program drive this window, so an installed copy refuses to open with one.
const debugged = app.isPackaged && ['remote-debugging-port', 'remote-debugging-pipe', 'inspect', 'inspect-brk'].some((x) => app.commandLine.hasSwitch(x));
if (debugged || !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (sh) sh.showWindow(); });
  app.whenReady().then(start);
}
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { if (app.isReady()) globalShortcut.unregisterAll(); });
let ending = false; // Windows itself is shutting down, which is no time for an installer
app.on('before-quit', () => { if (!quitting && !ending && updates) { try { updates.onClose(); } catch (e) { console.error(e.message); } } quitting = true; if (!DEMO) save('history.json', history); if (lib) lib.stop(); if (vpn) vpn.stop(); if (fans) fans.stop(); if (care) care.stop(); if (talk) talk.close(); if (disc) disc.stop(); if (stream) stream.stop(); if (tv) tv.stop(); if (sensorProc) sensorProc.kill(); });

function start() {
  steamCache = load('steam.json', {}); prefs = load('prefs.json', {}); history = DEMO ? require('./lib/demo').history : load('history.json', []);
  app.setAppUserModelId('app.rigscout.desktop');
  sh = require('./shell')({ prefs, savePrefs, getWin: () => win, send, getLive: () => live, history, PS, onOverlay: () => livePing() });
  care = require('./care')({ prefs, savePrefs, send, notify: (...a) => sh.notify(...a), win: () => win, PS, psArgs, DEMO, settings: () => sh.settings() });
  frames = require('./frames')({ NATIVE, PS, psArgs, DEMO, send: (ch, v) => { send(ch, v); if (ch === 'fps') sh.fps(v); }, settings: () => sh.settings() }); repair = require('./repair')({ PS, psArgs, DEMO, send });
  ages = require('./ages')({ get, load, save, prefs: () => prefs, savePrefs, DEMO }); shop = require('./shop')({ ages, get, load, save, send, DEMO, notify: (...a) => sh.notify(...a), open: (u) => shell.openExternal(u), steamHere: () => !!(rig && rig.steamPath), list: async (force) => (await lib.list(rig ? resOf() : '1080p', force)).games.map((g) => ({ key: g.key, name: g.name, store: g.store })) }); win0.push(() => shop.look().catch(() => {}));
  gear = require('./gear')({ prefs, savePrefs, load, save, send, contacts, notify: (...a) => sh.notify(...a), PS, psArgs, DEMO, steamRoot: () => (rig && rig.steamPath ? path.normalize(rig.steamPath) : null) }); gear.start();
  clips = require('./clips')({ app, prefs, savePrefs, win: () => win, PS, psArgs, DEMO });
  tv = require('./tv')({ prefs, savePrefs, win: () => win, send, notify: (...a) => sh.notify(...a), show: () => sh.showWindow(), PS, psArgs, DEMO }); lib = require('./library')({ onGame: (on, g) => { care.power.game(on); tv.game(on); gameChanged(on); if (on) rivals.begin(g).catch(() => {}); else rivals.end(); }, beforePlay: async (g) => { if (brains) brains.sleep(); await rivals.before(g).catch(() => {}); return tv.ready(); }, frames, xboxId: async () => (await online()).xbox, app, prefs, savePrefs, load, save, send, get, net, PS, psArgs, DEMO, rig: () => rig, win: () => win, steamLibrary, fillGames, gameRow, tuned, builtIn: (n, id) => GAMES.find((g) => (id && g.appid === String(id)) || sameGame(g.name, n)), settings: () => sh.settings(), overlayOn: () => sh.overlayOn(), toggleOverlay: () => sh.toggleOverlay() });
  { let cache = null, when = 0; const base = () => { if (!cache || Date.now() - when > 20000) { cache = lib.friendBase(); when = Date.now(); } return cache; }; friends = require('./friends')({ prefs, savePrefs, send, get, base, xboxFriends: () => lib.xboxFriends(), DEMO, load, save }); }
  talk = require('./community')({ prefs, savePrefs, load, save, send, net, DEMO, notify: (...a) => { if (has('people')) sh.notify(...a); }, open: () => line9() && !!(services && services.talk) || process.env.RIGSCOUT_COMMUNITY === '1', reach: () => reach, again: () => joinIn(), onSignal: (from, m) => stream.got(from, m), mayUse: (...a) => journey.mayUse(...a), owns: (id) => !!prizes && prizes.owns(id), describe: (...a) => journey.describe(...a), playing: () => lib.now(), focused: () => !!(win && win.isFocused()) });
  cloud = require('./cloud')({ line: talk.line, saves, prefs, savePrefs, send, pcName: () => String(require('os').hostname() || 'A PC').replace(/[^\w .-]/g, '').slice(0, 40) || 'A PC', DEMO, demo: DEMO ? require('./lib/demo').cloud : null }); if (!DEMO && LATER.cloudSaves) setInterval(() => cloud.daily().catch(() => {}), 36e5);
  // What a phone may see: what the parts are called, how warm they are, how full the drives are, and what needs a look. No files, no names of anything private.
  const mine10 = () => { const l = live || {}, sh9 = (x) => String(x || '').replace(/\((R|TM)\)|NVIDIA |AMD |Intel |GeForce |Radeon | \d+-Core Processor| CPU.*$/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 40), now = lib && lib.now(); return rig ? { v: 1, app: app.getVersion(), gpu: rig.gpu ? sh9(rig.gpu.name) : null, cpu: sh9(rig.cpu.name), cpuTemp: l.cpuTemp != null ? Math.round(l.cpuTemp) : null, gpuTemp: l.gpuTemp != null ? Math.round(l.gpuTemp) : null, ramPct: l.ramLoad != null ? Math.round(l.ramLoad) : null, drives: rig.volumes.slice(0, 5).map((v) => ({ id: String(v.id).slice(0, 3), free: Math.round(v.freeGB), size: Math.round(v.sizeGB) })), game: now ? String(now.name).slice(0, 60) : null, up: Math.round(require('os').uptime() / 60), todo: A.health(rig, live, prefs.hidden).issues.filter((x) => x.level !== 'info').slice(0, 4).map((x) => String(x.title).slice(0, 80)) } : { v: 1, app: app.getVersion() }; };
  mypc = require('./mypc')({ line: talk.line, prefs, savePrefs, look: async () => { const o = mine10(); if (prefs.mypc && prefs.mypc.games) try { const N = require('./lib/onpc'), b = brains && brains.state(); o.lib = N.card({ games: await lib.brief(), steam: steamLibrary(), extra: b && b.busy ? [{ n: 'Wingman\u2019s full brain', pct: Math.min(100, Math.floor(b.got * 100)), gb: Math.round(b.gb * (1 - b.got) * 10) / 10, s: 'runs' }] : [] }); return N.fit(o); } catch { /* the rest of the card still goes */ } return o; }, name: () => String(require('os').hostname() || 'My PC').replace(/[^\w .-]/g, '').slice(0, 40) || 'My PC', call: async (ch, ...a) => acts9.get(ch)(...a), made, send, DEMO }); if (!DEMO) setInterval(() => mypc.beat().catch(() => {}), 15000);
  changes = require('./changes')({ load: () => (DEMO ? require('./lib/demo').changes : load('changes.json', [])), save: (l) => { if (!DEMO) save('changes.json', l); }, tell: (v) => send('changes', v), ways: { startup: (was, b) => tools('startup', { place: b.place, name: b.name, on: !!was }), plan: (was) => tools('power', { id: String(was) }), mode: (was) => care.power.choose(String(was)), mod: (was, b) => mods.flip(String(b.name), !!was), fans: (was) => fans.turn(!!was), dns: async () => { const r = await gear.whyFix('dnsauto'); if (!r.good) throw new Error('Windows did not allow it. Try again and press Yes when it asks.'); } } });
  slips = require('./slips')({ load: () => load('slips.json', []), save: (l) => save('slips.json', l), prefs, savePrefs, version: app.getVersion(), windows: process.platform === 'win32' ? `Windows ${+require('os').release().split('.')[2] >= 22000 ? 11 : 10} (${require('os').release()})` : process.platform, post: (x) => talk.sendSlip(x), tell: (v) => send('slips', v) });
  journey = require('./journey')({ prefs, savePrefs, load, save, send, get, DEMO, notify: (...a) => sh.notify(...a), quiet: () => (prefs.community || {}).status === 'dnd', owns: (id) => !!prizes && prizes.owns(id), talk: () => talk.counts(), claim: (...a) => talk.claim(...a), facts: () => { const f = lib.facts(), n = DEMO ? [] : load('net.json', []); Object.assign(f.stats, { rigScore: rig ? (score(rig) || {}).points || 0 : 0, netTests: n.length, lowPing: n.some((x) => x.ping != null && x.ping < 15) ? 1 : 0, benches: DEMO ? 0 : load('bench.json', []).length, cleanScan: prefs.cleanScans || 0, healthy: rig && live && !A.health(rig, live, []).issues.length ? 1 : 0 }); return f; } });
  updates = require('./updates')({ app, PS, psArgs, DEMO, REPO, get, grab: grabFile, send, store: !!process.windowsStore, quit: () => app.quit(), prefs, savePrefs, calm: () => !(lib && lib.now()) });
  if (!DEMO && !SELF_TEST && process.env.RIGSCOUT_TEST !== '1') { setTimeout(() => updates.quiet(), 90000); setInterval(() => updates.quiet(), 4 * 36e5); }
  saves = require('./saves')({ spare: () => path.join(app.getPath('userData'), 'before-restore'), prefs, savePrefs, DEMO, cloud: cloudFolders, pickFolder: async (title) => { const r = await dialog.showOpenDialog(win, { title, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; }, openPath: async (p) => { const e = await shell.openPath(p); if (e) throw new Error(e); return true; },
    roots: () => ({ home: app.getPath('home'), docs: app.getPath('documents'), roaming: app.getPath('appData'), local: process.env.LOCALAPPDATA || null, low: process.env.LOCALAPPDATA ? path.join(path.dirname(process.env.LOCALAPPDATA), 'LocalLow') : null }) });
  homes = require('./homes')({ prefs, savePrefs, DEMO });
  team = require('./team')({ line: talk.line, rows: (t, c) => talk.line.rows(t, c), prefs, savePrefs, plays: () => lib.plays(), send, DEMO, demo: [{ name: 'PixelPaladin', avatar: 'a11', colour: 'disk', days: 4, mins: 520, games: 3 }, { name: 'MoonRanger', avatar: 'a14', colour: 'gpu', days: 2, mins: 190, games: 1 }] }); if (!DEMO) { setInterval(() => { if (has('people')) team.look().catch(() => {}); }, 10 * 6e4); setInterval(() => { if (has('people')) team.helped().catch(() => {}); }, 30 * 6e4); setTimeout(() => { if (has('people')) team.helped().catch(() => {}); }, 6e4); }
  prizes = require('./prizes')({ heat: () => DEMO || !live || live.gpuTemp != null, team: () => team.stamps(), room: () => !!rig && rig.volumes.length > 0 && rig.volumes.every((v) => v.freeGB >= Math.min(30, v.sizeGB * .1)), prefs, savePrefs, load, save, send, DEMO, journey, facts: () => lib.facts(), plays: () => lib.plays(), rarity: (k) => journey.rarity(k), notify: (...a) => sh.notify(...a), quiet: () => (prefs.community || {}).status === 'dnd' });
  disc = require('./discord')({ fetch: (u, o) => net.fetch(u, { ...o, credentials: 'omit', signal: AbortSignal.timeout(15000) }), open: (u) => shell.openExternal(u), cfg: async () => (await online()).discord, playing: () => lib.now(), enabled: () => has('people') && talk.showOnDiscord() && (prefs.community || {}).status !== 'offline' }); if (!DEMO) disc.start();
  if (!DEMO) { joinIn(); setInterval(() => { if (reach === 'no') joinIn(); }, 6e4); if (process.env.RIGSCOUT_TEST !== '1') setTimeout(() => { if (has('awards')) journey.look().catch(() => {}); }, 45000); setInterval(() => { if (has('awards')) try { journey.check(); prizes.check(); } catch { /* next time */ } }, 5 * 6e4); }
  player = require('./player')({ win: () => win, contacts, DEMO }); stream = require('./stream')({ win: () => win, talk: () => talk, send, notify: (...a) => sh.notify(...a), adult: () => ages.adult(), contacts, DEMO });
  looks = require('./looks')({ prefs, savePrefs, pick: (k, w) => lib.pickArt(k, w), drop: (k) => lib.dropArt(k), level: () => { try { return journey.level(); } catch { return 1; } }, grown: () => ages.state().on, owns: (id) => !!prizes && prizes.owns(id) });
  fans = require('./fans')({ prefs, savePrefs, send, notify: (...a) => sh.notify(...a), PS, psArgs, DEMO, store: !!process.windowsStore }); if (!DEMO && process.env.RIGSCOUT_TEST !== '1') setTimeout(() => fans.resume(), 8000);
  // Which games are here, and how long each platform was played.
  const played = async () => { try { const l = await lib.list(rig ? resOf() : '1080p'), hours = {}; for (const g of l.games) if (g.store === 'xbox' || g.store === 'steam') hours[g.store] = (hours[g.store] || 0) + g.mins / 60; return { games: l.games.map((g) => g.name), hours, linked: l.card.tiles.filter((t) => !t.auto).map((t) => String(t.store).toLowerCase().replace(/^nintendo.*/, 'nintendo')) }; } catch { return { games: [], hours: {}, linked: [] }; } };
  charts = require('./charts')({ get, load, save, prefs, savePrefs, ages, DEMO, REPO, usage: played, demoNames: () => require('./lib/demo').topSteam });
  const askMods = async (u, o = {}) => { const r = await net.fetch(u, { ...o, credentials: 'omit', headers: { 'User-Agent': `anzalduajulian15-creator/RigWingman/${app.getVersion()} (rigwingman.com)`, ...(o.headers || {}) }, signal: AbortSignal.timeout(o.wait || 20000) }); if (!r.ok) throw new Error(r.status === 429 ? 'Modrinth is busy. Wait a minute, then try again.' : 'Modrinth could not be reached. Try again soon.'); return r; };
  const grabMod = async (u, max) => { const r = await askMods(u, { wait: 180000, redirect: 'error' }); if (+r.headers.get('content-length') > max) throw new Error('That file is too big.'); const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Error('That file is too big.'); return b; };
  mods = require('./mods')({ get: async (u) => JSON.parse(await readCapped(await askMods(u), 8e6)), post: async (u, b) => JSON.parse(await readCapped(await askMods(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), 8e6)), grab: grabMod, prefs, savePrefs, pickFolder: async (title) => { const r = await dialog.showOpenDialog(win, { title, properties: ['openDirectory', 'showHiddenFiles'] }); return r.canceled ? null : r.filePaths[0]; }, trash: (p) => shell.trashItem(p), openPath: async (p) => { const e = await shell.openPath(p); if (e) throw new Error(e); return true; }, games: async () => (await played()).games, scanFile: (p) => care.guard.file(p), DEMO, home: () => path.join(app.getPath('appData'), '.minecraft') });
  // Thunderstore: the list arrives in pieces, and a download may only end on Thunderstore's own file server.
  const askStorm = async (u, wait) => { const c = new AbortController(), t = setTimeout(() => c.abort(), wait), r = await net.fetch(u, { credentials: 'omit', signal: c.signal, headers: { 'User-Agent': `RigWingman/${app.getVersion()} (rigwingman.com)` } }).catch(() => { throw new Error('Thunderstore could not be reached. Try again soon.'); }), at = new URL(r.url || u); if (at.protocol !== 'https:' || !require('./lib/thunder').OURS.test(at.hostname)) { c.abort(); throw new Error('The download came from an unexpected place, so it was stopped.'); } if (!r.ok) throw new Error(r.status === 429 ? 'Thunderstore is busy. Wait a minute, then try again.' : 'Thunderstore could not be reached. Try again soon.'); return { r, end: () => clearTimeout(t) }; };
  const drink = async (u, max, take) => { const { r, end } = await askStorm(u, 15 * 6e4), rd = r.body.getReader(); let n = 0; try { for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) throw new Error('That file is too big.'); take(value); } } finally { end(); rd.cancel().catch(() => {}); } };
  thunder = require('./thunder')({ stream: async (u, take) => { const d = new TextDecoder(); await drink(u, 9e8, (v) => take(d.decode(v, { stream: true }))); take(d.decode()); }, grab: async (u, max) => { const l = []; await drink(u, max, (v) => l.push(Buffer.from(v))); return Buffer.concat(l); }, load, save, openPath: async (p) => { const e = await shell.openPath(p); if (e) throw new Error(e); return true; }, games: () => lib.folders(), playing: () => lib.now(), scanFile: (p) => care.guard.file(p), temp: () => app.getPath('temp'), DEMO, demo: DEMO ? require('./lib/demo').thunder : null });
  vpn = require('./vpn')({ prefs, savePrefs, send, get, PS, psArgs, DEMO, closeSockets: () => webSession.defaultSession.closeAllConnections() });
  Menu.setApplicationMenu(null);
  // Everything is refused, except the microphone while its own test is open in RigWingman's own window.
  const ours = (w, p, d) => { try { return !!(win && w === win.webContents && p === 'media' && gear.micOpen() && new URL(w.getURL()).protocol === 'file:' && !([].concat(d.mediaTypes || d.mediaType || []).includes('video'))); } catch { return false; } };
  webSession.defaultSession.setPermissionRequestHandler((w, p, cb, d) => cb(ours(w, p, d || {})));
  webSession.defaultSession.setPermissionCheckHandler((w, p, _o, d) => ours(w, p, d || {}) || (p === 'hid' && !!win && w === win.webContents));
  webSession.defaultSession.webRequest.onBeforeRequest((d, cb) => { contacts.note(d.url); cb({}); });
  win = new BrowserWindow({ width: 1320, height: 860, minWidth: 980, minHeight: 640, backgroundColor: '#1b1547', title: 'RigWingman', show: false, icon: path.join(__dirname, 'ui', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  let backAt = 0; win.on('focus', () => { if (Date.now() - backAt > 15000) { backAt = Date.now(); for (const f of win0) f(); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.once('ready-to-show', () => { if (!(process.argv.includes('--hidden') && sh.settings().tray)) win.show(); });
  win.on('query-session-end', () => { ending = true; }); win.on('session-end', () => { ending = true; });
  win.on('close', (e) => { if (sh.settings().tray && !quitting) { e.preventDefault(); win.hide(); } });
  // If the page itself dies, it opens again. Twice in a minute means something is really wrong, and then it stays closed.
  let died = 0; win.webContents.on('render-process-gone', (_e, d) => { if (d.reason === 'clean-exit') return; slip('window', `The window ended: ${d.reason}`); if (Date.now() - died > 60000 && !win.isDestroyed()) { died = Date.now(); win.reload(); } });
  for (const e of ['focus', 'blur', 'show', 'hide', 'minimize', 'restore']) win.on(e, () => setTimeout(pace, 50));
  for (const e of ['focus', 'show', 'restore']) win.on(e, () => rest.wake()); for (const e of ['blur', 'hide', 'minimize']) win.on(e, () => rest.plan());
  win.on('closed', () => { win = null; sh.closeOverlay(); });
  sh.apply(); sh.hotkey(); tv.start();
  // Lights: only devices that follow the open lighting standard, only from RigWingman's own window.
  const lit = (d) => !!d && [].concat(d.collections || []).some((c) => c.usagePage === 0x59);
  webSession.defaultSession.setDevicePermissionHandler((d) => d.deviceType === 'hid' && lit(d.device)); webSession.defaultSession.on('select-hid-device', (e, d, cb) => { e.preventDefault(); const x = d.deviceList.find(lit); cb(x ? x.deviceId : null); });
  setInterval(checkWatches, 30 * 6e4); setTimeout(checkWatches, 20000);
  setInterval(() => { if (!DEMO) save('history.json', history); }, 5 * 6e4);
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  if (SELF_TEST) win.webContents.once('did-finish-load', selfTest); else vpn.start();
  if (DEMO) setInterval(() => gotLive(require('./lib/demo').live()), 2000);
  else if (process.platform === 'win32') startSensors(); else sensorError = 'Live sensors need Windows.';
}

// Large files go straight to the disk in pieces, so the window never freezes. Only GitHub's own addresses are accepted, and the fingerprint comes back to be checked.
async function grabFile(url, to, size, onPart) {
  // A line that stays silent for a minute is given up, so an update can never wait forever.
  const line = new AbortController(); let clock = null; const alive = () => { clearTimeout(clock); clock = setTimeout(() => line.abort(), 60000); }, cut = new Promise((_, no) => line.signal.addEventListener('abort', () => no(new Error('The download stopped. Check your internet and try again.')))); cut.catch(() => {}); alive();
  let r; try { r = await Promise.race([net.fetch(url, { credentials: 'omit', signal: line.signal }), cut]); } catch (e) { clearTimeout(clock); throw e; } const host = new URL(r.url || 'https://x').hostname; if (!r.ok) clearTimeout(clock); if (!r.ok || !(host === 'github.com' || host.endsWith('.githubusercontent.com'))) throw new Error('The download could not start. Check your internet and try again.');
  const hash = require('crypto').createHash('sha256'), out = fs.createWriteStream(to, { flags: 'wx' }), rd = r.body.getReader(); let n = 0, bad = null; out.on('error', (e) => { bad = e; });
  try { for (;;) { const { done, value } = await Promise.race([rd.read(), cut]); if (done) break; alive(); n += value.length; if (n > size + 1024) { await rd.cancel(); throw new Error('The download was bigger than expected, so it was stopped.'); } hash.update(value); if (bad) throw new Error('The disk is full or could not be written.'); if (!out.write(value)) await new Promise((ok) => out.once('drain', ok).once('error', ok)); onPart(n); } } finally { clearTimeout(clock); await new Promise((ok) => out.end(ok)); }
  if (n !== size) throw new Error('The download stopped half way. Try again.'); return hash.digest('hex');
}
// Folders on this PC that a cloud service copies by itself.
function cloudFolders() { const h2 = app.getPath('home'), e = process.env; return [['onedrive', 'OneDrive', e.OneDrive || e.OneDriveConsumer], ['dropbox', 'Dropbox', path.join(h2, 'Dropbox')], ['gdrive', 'Google Drive', 'G:\\My Drive'], ['icloud', 'iCloud Drive', path.join(h2, 'iCloudDrive')]].filter((x) => x[2]).map(([id, name, p]) => ({ id, name, path: p })); }
let lastGame = null;
// A section that is switched off does nothing in the background. Cloud saves and the phone page need the account, so those keep the line open.
const has = (k) => !(sh.settings().off || []).includes(k), line9 = () => has('people') || (LATER.cloudSaves && !!(prefs.cloud || {}).codeAt) || !!(prefs.mypc || {}).on;
const rest = require('./rest')({ win: () => win, file: path.join(__dirname, 'ui', 'index.html'), playing: () => resting, hush: () => { require('./lib/sense').rest(); if (thunder) thunder.drop(); require('./lib/tidy').soon(3000); webSession.defaultSession.clearCodeCaches({}).catch(() => {}); }, busy: () => SELF_TEST });
let resting = false; function gameChanged(on) { resting = !!on; rest.plan(); if (!on && win && !win.isDestroyed() && win.isVisible() && !win.isMinimized()) setTimeout(() => rest.wake(), 1500); if (brains) brains.game(on); if (on) { setTimeout(() => { const n = lib && lib.now(); lastGame = n ? n.name : lastGame; }, 200); return; } const name = lastGame; lastGame = null; if (name && saves) setTimeout(() => saves.closed(name).then((g) => { if (g) send('saved', g); return cloud && cloud.closed(name); }).then((g) => { if (g) send('saved', g + ' in the cloud'); }).catch(() => {}), 4000); }

function gotLive(v) {
  v = require('./lib/shape').live(v); if (!v) return; pace();
  live = v; sensorError = null; sh.onLive(v);
  if (session) session.push(v); if (lib) lib.live(v);
  send('live', v);
}
function track(o) {
  for (const x of [].concat(o.hw || [])) for (const s of [].concat(x.sensors || [])) {
    const k = x.name + '|' + s.t + '|' + s.n, e = extremes.get(k);
    if (e) { e[0] = Math.min(e[0], s.v); e[1] = Math.max(e[1], s.v); } else extremes.set(k, [s.v, s.v]);
  }
}
// Reads sensors every two seconds while someone is looking, and every six while RigWingman is out of the way.
let paceNow = 0; const paceFile = () => path.join(app.getPath('userData'), 'pace.txt');
function pace() { if (DEMO || process.platform !== 'win32') return; const ms = (win && win.isVisible() && !win.isMinimized() && win.isFocused()) || sh.overlayOn() || session ? 2000 : 6000; if (ms !== paceNow) { paceNow = ms; try { fs.writeFileSync(paceFile(), String(ms)); } catch { /* two seconds is the fallback */ } } }
// In competition mode the reader starts again without its extra driver.
let lightNow = false; function lighter(on) { if (lightNow === on) return; lightNow = on; if (sensorProc) { const p = sensorProc; p.swap = true; p.kill(); startSensors(); } }
function startSensors(tries = 0) {
  let buf = '', failed = null;
  const p = sensorProc = spawn(PS, psArgs('sensors.ps1', '-ParentPid', String(process.pid), '-Pace', paceFile(), ...(lightNow ? ['-Light'] : [])), { windowsHide: true });
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        const o = A.normalize(JSON.parse(line));
        if (o.error) failed = o.error; else { tries = 0; lastRaw = o; track(o); gotLive(summarize(o, rig && rig.gpu && rig.gpu.name)); }
      } catch { /* partial line from a process that is closing */ }
    }
  });
  let err = '';
  p.stderr.on('data', (d) => { err = (err + d).slice(-600); });
  p.on('error', (e) => { failed = e.message; });
  p.on('close', () => {
    if (quitting || p.swap) return;
    live = null;
    if (tries < 2) { setTimeout(() => startSensors(tries + 1), 3000); return; }
    sensorError = failed || err.trim() || 'The sensor reader stopped.'; send('live-error', sensorError);
  });
}
function scan() {
  if (DEMO) return Promise.resolve(structuredClone(require('./lib/demo').scan));
  if (process.platform !== 'win32') return Promise.reject(new Error('RigWingman scans Windows PCs. Run "npm run demo" to preview it here.'));
  return new Promise((ok, no) => execFile(PS, psArgs('scan.ps1'), { windowsHide: true, maxBuffer: 16e6, timeout: 120000 }, (e, out, err) => {
    try { ok(JSON.parse(out.trim())); } catch { no(new Error((err || (e && e.message) || 'Windows returned no hardware details.').slice(0, 400))); }
  }));
}
const RES = new Set(['1080p', '1440p', '4K']);
const resOf = (r) => (RES.has(r) ? r : rig.nativeRes);
async function get(url, as = 'json') {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try { const r = await net.fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); const t2 = await readCapped(r, 8e6); return as === 'json' ? JSON.parse(t2) : t2; } finally { clearTimeout(t); }
}

function tools(action, data) {
  if (DEMO) {
    const d = require('./lib/demo').tools, was = d.temp;
    if (action === 'startup') d.startup.find((x) => x.name === data.name).on = data.on; if (action === 'power') d.power.forEach((p) => { p.on = p.id === data.id; }); if (action === 'clean') d.temp = { mb: 0, files: 0 };
    return Promise.resolve(action === 'list' ? structuredClone(d) : action === 'clean' ? was : { done: true });
  }
  if (process.platform !== 'win32') return Promise.reject(new Error('Only available on Windows.'));
  const args = ['-Action', action]; if (data) args.push('-Data', Buffer.from(JSON.stringify(data)).toString('base64'));
  return new Promise((ok, no) => execFile(PS, psArgs('tools.ps1', ...args), { windowsHide: true, maxBuffer: 8e6, timeout: 180000 }, (e, out, err) => {
    let x; try { x = A.normalize(JSON.parse(out.trim())); } catch { return no(new Error((err || (e && e.message) || 'Windows did not answer.').slice(0, 300))); }
    if (x.error) no(new Error(x.error)); else ok(x);
  }));
}

// ---- Steam ----
function steamLibrary() {
  if (!rig || !rig.steamPath) return [];
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const root = path.normalize(rig.steamPath), dirs = new Map([[root.toLowerCase(), root]]);
  for (const m of read(path.join(root, 'steamapps', 'libraryfolders.vdf')).matchAll(/"path"\s+"([^"]+)"/g)) { const d = path.normalize(m[1].replace(/\\\\/g, '\\')); dirs.set(d.toLowerCase(), d); }
  const out = [];
  for (const d of dirs.values()) {
    let list = []; try { list = fs.readdirSync(path.join(d, 'steamapps')); } catch { continue; }
    for (const f of list.filter((x) => /^appmanifest_\d+\.acf$/.test(x))) {
      const t = read(path.join(d, 'steamapps', f)), v = (k) => (new RegExp(`"${k}"\\s+"([^"]*)"`).exec(t) || [])[1];
      const name = v('name'); if (name && !/redistributable|proton|steam linux|steamworks|SteamVR/i.test(name)) out.push({ appid: v('appid'), name, dir: /^[^\\/:*?"<>|]+$/.test(v('installdir') || '') && !/^\.+$/.test(v('installdir')) ? path.join(d, 'steamapps', 'common', v('installdir')) : null, flags: v('StateFlags'), need: v('BytesToDownload'), have: v('BytesDownloaded'), at: v('LastUpdated'), gb: Math.round(+v('SizeOnDisk') / 1e9) || 0 });
    }
  }
  return out;
}
const builtIn = (id) => GAMES.find((g) => g.appid === String(id));
async function fetchGame(id) {
  id = String(id).replace(/\D/g, ''); const hit = steamCache[id];
  if (hit && Date.now() - hit.at < 7 * 864e5) return hit.game;
  const r = await get(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=us&l=en`).catch((e) => { if (hit) return null; throw /HTTP/.test(e.message) ? e : new Error('Steam could not be reached. Games you checked before still work offline.'); }); if (!r && hit) return hit.game;
  const d = r && r[id] && r[id].success && r[id].data; if (!d) throw new Error('Steam has no details for this game.');
  const b = builtIn(id), words = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter((w) => w.length > 2 && w !== 'the');
  if (b && !words(b.name).some((w) => words(d.name).includes(w))) throw new Error('Title mismatch.');
  ages.learn(id, d); const game = O.gameFromSteam(id, d, b);
  steamCache[id] = { at: Date.now(), game }; save('steam.json', steamCache);
  return game;
}
let filling = false;
async function fillGames() {
  if (filling) return; filling = true;
  const ids = [...new Set([...GAMES.map((g) => g.appid), ...steamLibrary().slice(0, 80).map((g) => g.appid), ...(lib ? lib.twins().slice(0, 80) : [])].filter(Boolean))];
  let misses = 0;
  for (const id of ids) {
    const hit = steamCache[id]; if (hit && Date.now() - hit.at < 7 * 864e5) continue;
    try { await fetchGame(id); misses = 0; send('games-changed'); if (lib && lib.twins().includes(String(id))) send('library-changed'); } catch (e) { if (e.message !== 'Title mismatch.' && !/no details/.test(e.message) && ++misses >= 4) break; }
    // Steam limits how fast it can be asked.
    await new Promise((r) => setTimeout(r, 1600));
  }
  filling = false;
}
// A game rated above 13 that is not on this PC keeps its picture and its store link to itself until an adult says yes.
const hush = (g) => { if (!g.appid || g.installed) return g; const a = ages.known(g.appid), s = ages.see(a, g.name); return { ...g, age: a && a.label, locked: s === 'mature' || s === 'never', image: s === 'mature' || s === 'never' ? null : g.image }; };
function gameRow(g, res, installed) {
  const c = g.appid && steamCache[g.appid], x = c ? c.game : g;
  const show = (k) => (typeof k === 'string' ? k.replace(/\b(rtx|gtx|gt|rx|hd|ti|xt)\b/g, (s) => s.toUpperCase()).replace('super', 'Super').replace('ryzen', 'Ryzen').replace(/(\d{4})x\b/, '$1X').replace('TI', 'Ti') : null);
  const asks = x.asks || { min: { gpu: show(g.minGpu), cpu: show(g.minCpu) }, rec: { gpu: show(g.recGpu), cpu: show(g.recCpu) } };
  return { name: x.name || g.name, appid: g.appid || null, image: x.image || null, price: x.price || null, off: x.off || 0, live: !!x.live, asks, ram: [x.minRam, x.recRam], gb: x.gb ? Math.max(1, Math.round(x.gb)) : null, installed: !!installed, verdict: A.gameVerdict(x, rig, res) };
}
const tuned = (g, r, last) => ({ ...g, tune: rig ? T.best(g, rig, r, last) : null });

// ---- Deals ----
const FEEDS = [['Tom\u2019s Hardware', 'https://www.tomshardware.com/feeds/tag/deals'], ['Slickdeals', 'https://feeds.feedburner.com/SlickdealsnetFP']];
async function deals(force) {
  if (DEMO && process.env.RIGSCOUT_FEED) { feed = { at: Date.now(), items: JSON.parse(fs.readFileSync(process.env.RIGSCOUT_FEED, 'utf8')), failed: [] }; }
  if (!feed || force || Date.now() - feed.at > 15 * 6e4) {
    const failed = [], got = await Promise.all(FEEDS.map(([n, u]) => get(u, 'text').then((x) => O.parseFeed(x, n)).catch(() => { failed.push(n); return []; })));
    const items = got.flat().filter((d) => Date.now() - d.date < 14 * 864e5).sort((a, b) => b.date - a.date);
    feed = { at: Date.now(), items, failed };
    // Offline: show the last deals this PC saw, and say when that was.
    if (items.length) save('deals.json', feed); else if (failed.length) { const old = load('deals.json', null); if (old && Array.isArray(old.items)) feed = { ...old, at: 0, failed, saved: old.at }; }
  }
  return feed;
}
const bbKey = () => { try { return prefs.bbKey ? safeStorage.decryptString(Buffer.from(prefs.bbKey, 'base64')) : null; } catch { return null; } };
async function priceFor(name) {
  const f = await deals().catch(() => null);
  const out = { links: O.shopLinks(name), posts: f ? f.items.filter((d) => O.samePart(d.title, name)).slice(0, 2) : [], store: null, note: null };
  const key = bbKey();
  if (key) {
    const words = name.replace(/\(.*?\)/g, '').split(/\s+/).filter((w) => /^[a-z0-9]+$/i.test(w) && !/^(geforce|radeon|kit|memory)$/i.test(w));
    try {
      const r = await get(`https://api.bestbuy.com/v1/products(${words.map((w) => 'search=' + encodeURIComponent(w)).join('&')}&salePrice>40)?format=json&pageSize=50&sort=salePrice.asc&show=name,salePrice,regularPrice,onSale,url,onlineAvailability&apiKey=${encodeURIComponent(key)}`);
      const p = (r.products || []).filter((x) => x.onlineAvailability !== false && O.samePart(x.name, name))[0];
      if (p && /^https:/.test(p.url)) out.store = { store: 'Best Buy', name: p.name, price: p.salePrice, was: p.onSale ? p.regularPrice : null, url: p.url }; else out.note = 'Best Buy has none in stock right now.';
    } catch (e) { out.note = /403|401/.test(e.message) ? 'Best Buy rejected the saved key.' : 'Best Buy could not be reached.'; }
  }
  return out;
}

// Lets people name a part RigWingman did not recognize.
function applyOverride(x) {
  const s = sh.settings(); x.detected = { gpu: !!(x.gpu && x.gpu.match), cpu: !!x.cpu.match };
  // What Windows says about the case, unless the person corrected it.
  const hh = require('./lib/outside').hand(x.system); x.system.hand = hh ? hh.name : null; if (hh) x.system.laptop = true; x.system.found = x.system.laptop; if (s.really !== 'auto') x.system.laptop = s.really === 'laptop';
  if (s.gpuAs || s.cpuAs) { const y = P.withParts(x, { gpu: s.gpuAs, cpu: s.cpuAs }); if (s.gpuAs) x.gpu = { ...y.gpu, name: (x.gpu && x.gpu.name) || y.gpu.name }; x.cpu.match = y.cpu.match; }
  return x;
}
async function checkWatches() {
  if (resting || !has('shop')) return; // prices can wait until the game is closed
  if (!(prefs.watch || []).length) return;
  try {
    const f = await deals(); let changed = false;
    for (const w of prefs.watch) for (const d of f.items) {
      const p = d.price ? +d.price.replace(/[^\d.]/g, '') : null;
      if (p && p <= w.max && O.samePart(d.title, w.name) && !w.seen.includes(d.link)) { w.seen = [...w.seen, d.link].slice(-30); changed = true; sh.notify(`${w.name} for ${d.price}`, d.title, 'deals'); }
    }
    if (changed) savePrefs();
  } catch { /* offline: the next check tries again */ }
}
const myGames = () => prefs.myGames || [];

// ---- Calls from the window ----
// Only this app's own page may call these. Anything else that ever got loaded is turned away.
const HOME = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).href;
// Every request from the page comes through here. Heavy ones may only run a few at a time, so nothing on a page can flood the PC with windows or searches.
const ONCE = new Set(['ask-see', 'restart-admin', 'guard-scan', 'guard-remove', 'updates-look', 'updates-install', 'updates-apps', 'updates-app', 'brain-get', 'tool-clean', 'link-get']), HEAVY = new Set(['share', 'card-share', 'rig-card', 'ask-say', 'ask-look', 'find-say', 'fixer-ask', 'brain', 'brain-get', 'guard-scan', 'updates-look', 'updates-install', 'updates-apps', 'updates-app', 'game-check', 'print', 'screen', 'door', 'cloud-play', 'open', 'tools', 'tool-close', 'crashes', 'fans', 'scan', 'clips']), going = new Map();
const acts9 = new Map(), on = (ch, fn) => { acts9.set(ch, fn); return ipcMain.handle(ch, async (e, ...a) => { if (!e.senderFrame || e.senderFrame.url.split(/[?#]/)[0] !== HOME) return { error: 'Not allowed' }; const n = going.get(ch) || 0; if (n >= (ONCE.has(ch) ? 1 : HEAVY.has(ch) ? 4 : 40)) return { error: 'One moment, that is still running.' }; going.set(ch, n + 1); try { return { ok: await fn(...a) }; } catch (e) { return { error: e.message }; } finally { going.set(ch, going.get(ch) - 1); } }); };
on('scan', async () => { const woke = rest.took(); if (!(woke && rig)) { rig = applyOverride(A.describe(await scan())); noteRig(); } return { woke, rig, settings: sh.settings(), version: app.getVersion(), overlay: sh.overlayOn(), watch: prefs.watch || [], live, sensorError, demo: DEMO, hasKey: !!prefs.bbKey, budget: prefs.budget ?? 700 }; });
on('analyze', (res, budget) => {
  if (budget !== prefs.budget) { prefs.budget = +budget || 0; save('prefs.json', prefs); }
  const r = resOf(res); return { res: r, score: score(rig), balance: A.balance(rig, r), health: A.health(rig, live, prefs.hidden), upgrades: A.upgrades(rig, r, +budget || 0), parts: everyPart(rig, live, r, A.upgrades(rig, r, +budget || 0), prefs.own, hottest()), driver: driverCheck(rig.gpu), outside: require('./lib/outside').outside(rig, r), spares: require('./lib/spares').spares(rig, r, require('./lib/parts').wattsFor(rig.gpu && rig.gpu.match)) };
});
// The hottest minute of the last day says more about cooling than this moment does.
const hottest = () => { const from = Date.now() - 864e5, x = history.filter((y) => y[0] >= from), top = (k) => { const v = x.map((y) => y[k]).filter((z) => z != null); return v.length ? Math.max(...v) : null; }; return { cpu: top(1), gpu: top(2) }; };
on('clips', () => clips.list());
on('clip-show', (id) => clips.show(id));
on('clip-copy', (id) => clips.copy(id));
on('clip-remove', (id) => clips.remove(id));
on('clip-folder', (clear) => clips.folder(!!clear));
on('tv-get', () => tv.state()); on('tv-on', (id, name) => tv.enter(id, name && String(name).slice(0, 60))); on('tv-off', () => tv.leave()); on('tv-set', (c) => tv.set(c || {}));
on('crashes', () => (DEMO ? explainCrashes(require('./lib/demo').crashes, (p) => p) : new Promise((ok, no) => { if (process.platform !== 'win32') return no(new Error('Only available on Windows.')); execFile(PS, psArgs('crashes.ps1'), { windowsHide: true, maxBuffer: 4e6, timeout: 60000 }, async (e, out) => { let j; try { j = A.normalize(JSON.parse(out.trim().split('\n').pop())); } catch { return no(new Error('Windows did not share its crash records.')); } await lib.list('1080p').catch(() => {}); ok(explainCrashes(j, (p) => lib.nameOf(p))); }); })));
on('own-psu', (w, old) => { const n = +w; prefs.own = { psu: [350, 450, 500, 550, 600, 650, 700, 750, 850, 1000, 1200].includes(n) ? n : 0, old: !!old }; savePrefs(); return prefs.own; });
on('fps-status', () => frames.status());
on('fps-allow', (yes) => frames.allow(yes !== false));
on('repairs', () => repair.list());
on('repair', async (id) => { const r = await repair.run(String(id)); made(`Ran a repair: ${(repair.LIST[String(id)] || {}).name || id}`, { note: 'A repair puts Windows back to normal, so there is nothing to undo.' }); return r; });
on('services', () => (DEMO ? [{ name: 'Steam', page: 'https://store.steampowered.com/', state: 'up', text: 'Working' }, { name: 'Epic Games', page: 'https://status.epicgames.com/', state: 'part', text: 'Small problems', news: ['Sample: some players cannot sign in'] }, { name: 'Discord', page: 'https://discordstatus.com/', state: 'up', text: 'Working' }, { name: 'Cloudflare', page: 'https://www.cloudflarestatus.com/', state: 'up', text: 'Working' }] : require('./lib/status').look(get)));
const rivals = require('./rivals')({ PS, psArgs, DEMO, on: () => sh.settings().rival !== false, fans: () => fans, sensors: lighter, send: (...a) => send(...a) });
on('rivals', () => rivals.look());
// What RigWingman costs this PC. Measured on a press, never in the background.
let costing = null;
on('cost', () => costing ||= (async () => { const C9 = require('./lib/cost'); if (DEMO || process.platform !== 'win32') return C9.sum(DEMO && !SELF_TEST ? require('./lib/demo').cost : { rows: app.getAppMetrics().map((m) => ({ kind: 'app', mb: m.memory.workingSetSize / 1024, cpu: m.cpu.percentCPUUsage })) }); return C9.sum(await new Promise((ok, no) => execFile(PS, psArgs('cost.ps1', '-Id', String(process.pid)), { windowsHide: true, timeout: 60000, maxBuffer: 1e6 }, (e, out) => { try { ok(JSON.parse(out.trim().split('\n').pop())); } catch { no(new Error('Windows did not answer. Try again in a moment.')); } }))); })().finally(() => { costing = null; }));
on('contacts', () => (DEMO ? [{ host: 'store.steampowered.com', why: 'Game details, prices and service status', at: Date.now() - 4e4 }, { host: 'raw.githubusercontent.com', why: 'RigWingman settings', at: Date.now() - 3e5 }] : contacts.list()));
on('games', (res) => {
  const lib = steamLibrary(), mine = new Set(lib.map((g) => g.appid)), known = new Set(GAMES.map((g) => g.appid)), r = resOf(res);
  if (!DEMO) fillGames();
  const extra = (prefs.extra || []).filter((g) => !known.has(g.appid) && !mine.has(g.appid));
  return [...[...myGames(), ...extra].map((g) => ({ ...gameRow(g, r, false), own: true })), ...lib.filter((g) => !known.has(g.appid)).map((g) => gameRow(g, r, true)), ...GAMES.map((g) => gameRow(g, r, mine.has(g.appid)))].filter((g) => g.installed || ages.see(ages.known(g.appid), g.name) !== 'never').map((g) => tuned(hush(g), r));
});
on('game-search', async (q) => { const r = await get('https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=' + encodeURIComponent(String(q).slice(0, 80))); const l = (r.items || []).filter((x) => x.type === 'app' && !/\b(soundtrack|ost|art ?book)\b/i.test(x.name)).slice(0, 10), got = await ages.many(l.map((x) => x.id)); return l.filter((x) => ['ok', 'unrated'].includes(ages.see(got[x.id], x.name))).slice(0, 8).map((x) => ({ id: x.id, name: x.name })); });
on('age', () => ages.state()); on('age-on', (y, m) => ages.on(y, m)); on('age-off', () => ages.off()); on('game-pics', (id) => ages.pics(id));
on('game-check', async (id, res) => { const g = await fetchGame(id); if (ages.see(ages.known(id), g.name) === 'never') throw new Error('RigWingman does not show adults-only games.'); id = String(id); if (!builtIn(id) && !(prefs.extra ||= []).some((x) => x.appid === id)) { prefs.extra.push({ appid: id, name: g.name }); savePrefs(); } return tuned(hush(gameRow({ ...g, appid: String(id) }, resOf(res), false)), resOf(res)); });
on('deals', (force) => deals(force));
on('price', (name) => priceFor(String(name)));
on('save-key', (k) => {
  k = String(k || '').trim(); if (k && !safeStorage.isEncryptionAvailable()) throw new Error('Windows could not encrypt the key, so it was not saved.');
  if (k) prefs.bbKey = safeStorage.encryptString(k).toString('base64'); else delete prefs.bbKey; save('prefs.json', prefs); return !!k;
});
on('session', (go) => {
  if (go) { session = []; spikes = []; livePing(); return true; }
  const s = session || [], p = spikes || []; session = null; spikes = null; const out = A.judgeSession(s), slips = p.filter((x) => x == null || x > 100).length;
  // Tells network lag apart from a slow PC, which people often mix up.
  if (out.side && p.length > 20 && slips / p.length > .02) out.side.push(`Your internet hiccuped ${slips} time${slips > 1 ? 's' : ''} while you played. If players skipped around, that was the network, not your PC. The Internet page can help.`);
  return out;
});
on('open', (u) => { if (!linkAllowed(u)) throw new Error('RigWingman does not open links to that site.'); return shell.openExternal(new URL(u).href); });
on('copy', (t) => clipboard.writeText(String(t)));
on('restart-admin', () => new Promise((ok, no) => {
  if (process.platform !== 'win32') return no(new Error('Only available on Windows.'));
  const q = (s) => `'${s.replace(/'/g, "''")}'`, args = app.isPackaged ? '' : ` -ArgumentList ${q('"' + app.getAppPath() + '"')}`;
  app.releaseSingleInstanceLock();
  execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; Start-Process -FilePath ${q(process.execPath)}${args} -Verb RunAs`], { windowsHide: true }, (e) => {
    if (e) { app.requestSingleInstanceLock(); no(new Error('Windows did not get your approval, so nothing changed.')); } else { ok(true); app.quit(); }
  });
}));

on('settings', (c) => { const was = sh.settings().manner, had = line9(), s = sh.change(c); lib.watch(); if (had !== line9()) { if (had) talk.rest(); else joinIn(); } if (!has('wing') && brains) brains.sleep(); if (s.manner !== was && brains) brains.sleep(); return s; });
on('overlay', () => sh.toggleOverlay());
// Restarting is asked about in a window of Windows itself, which no page inside RigWingman can press for you.
async function restartPc() {
  if (DEMO) throw new Error('This is a sample PC.'); if (process.platform !== 'win32') throw new Error('Only available on Windows.');
  const r = await require('electron').dialog.showMessageBox(win, { type: 'question', title: 'RigWingman', message: 'Restart your PC now?', detail: 'Save your work first. Windows closes every program and starts fresh. It takes a minute or two.', buttons: ['Restart now', 'Not now'], defaultId: 1, cancelId: 1, noLink: true });
  if (r.response !== 0) return null; await new Promise((ok, no) => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'shutdown.exe'), ['/r', '/t', '5'], { windowsHide: true }, (e) => (e ? no(new Error('Windows did not restart. Use the Start menu, Power, Restart.')) : ok()))); return true;
}
on('screen', (id) => (id === 'restart' ? restartPc() : sh.openScreen(String(id))));
on('tools', () => tools('list'));
// Every change goes on one list with the value it had before, so it can be taken back.
// ---- Cloud saves ----
// A code that opens saves is shown in the window once. It can be written to a file that the person picks, and it is never logged.
let cloud = null; const up = (f, ch) => (...a) => { if (!LATER.cloudSaves) { if (ch === 'cloud') return { state: 'soon' }; if (ch === 'cloud-held') return []; throw new Error('Cloud saves come in a later version.'); } if (!cloud) throw new Error('RigWingman is still starting. Try again in a moment.'); return f(cloud, ...a); }, str = (x, n = 200) => String(x == null ? '' : x).slice(0, n);
for (const [ch, f] of Object.entries({ cloud: (c) => c.view(), 'cloud-start': (c, pw) => c.start(str(pw)), 'cloud-unlock': (c, x, kind) => c.unlock(str(x), kind), 'cloud-send': (c, id) => c.send(id == null ? null : str(id, 60)), 'cloud-drop': (c, id, undo) => c.drop(str(id, 60), !!undo), 'cloud-password': (c, pw) => c.password(str(pw)), 'cloud-code': (c) => c.code(), 'cloud-auto': (c, on) => c.auto(!!on), 'cloud-helper': (c, kind, name, person) => c.helper(str(kind, 10), str(name, 40), person == null ? null : str(person, 40)), 'cloud-unhelp': (c, id) => c.unhelp(str(id, 20)), 'cloud-held': (c) => c.held(), 'cloud-held-read': (c, id) => c.readHeld(str(id, 20)), 'cloud-held-drop': (c, o, id) => c.unheld(str(o, 40), str(id, 20)), 'cloud-ask': (c, id) => c.ask(str(id, 20)), 'cloud-stop': (c) => c.stop(), 'cloud-join': (c, paper, pw) => c.join(str(paper), str(pw)), 'cloud-out': (c, id) => c.out(str(id, 40)), 'cloud-close': (c) => c.close(), 'cloud-leave': (c) => c.leave() })) on(ch, up(f, ch));
on('cloud-back', up(async (c, id, n) => { const r = await c.back(str(id, 60), n); made(`Put back a save of ${r.name} from the cloud`, { note: 'The save you had before was kept first.' }); return r; }));
on('cloud-paper', async (x) => { const t = x || {}, what = t.kind === 'helper' ? 'helper' : 'mine', code = str(t.code, 120).toUpperCase(); if (!/^[0-9A-Z]{4}(-[0-9A-Z]{4}){5,15}$/.test(code)) throw new Error('There is no code to save.'); const text = what === 'helper' ? `RigWingman recovery card\r\n\r\nYou are keeping this for: ${str(t.owner, 40).replace(/[\r\n]/g, ' ')}\r\n\r\n${code}\r\n\r\nOn its own this code opens nothing. Keep it somewhere safe.\r\nGive it only to that person, face to face or when you hear their voice. RigWingman never asks for it.\r\n` : `RigWingman recovery code for my cloud saves\r\n\r\n${code}\r\n\r\nThis code opens my saves without the password. Keep it away from this PC, on paper or on a USB stick.\r\nRigWingman never asks for it.\r\n`; return saveAs(what === 'helper' ? 'RigWingman recovery card.txt' : 'RigWingman recovery code.txt', 'txt', 'Text file', text); });
let team = null; on('team', () => (team ? team.look() : null)); on('team-join', (yes) => { if (!team) throw new Error('RigWingman is still starting.'); return team.join(yes === true); }); on('c-thanks', (id) => talk.thanks(id));
let mypc = null; on('mypc', () => (mypc ? mypc.view() : null)); on('mypc-set', (x) => { if (!mypc) throw new Error('RigWingman is still starting.'); const o = x || {}; return mypc.set({ ...(typeof o.games === 'boolean' ? { games: o.games } : {}), ...(typeof o.on === 'boolean' ? { on: o.on } : {}), ...(typeof o.control === 'boolean' ? { control: o.control } : {}) }); });
let changes = null; const made = (what, o) => { try { if (changes) changes.add(what, o); } catch (e) { console.error(e.message); } }, MODE9 = { performance: 'Max', balanced: 'Mid', economy: 'Eco', own: 'my own Windows plan' };
on('changes', () => changes.view()); on('change-undo', (id) => changes.undo(id)); on('change-clear', () => changes.clear());
on('tool-startup', async (x) => { const d = { place: String(x.place), name: String(x.name), on: !!x.on }, r = await tools('startup', d); made(`${d.name} ${d.on ? 'starts' : 'no longer starts'} with Windows`, { key: `startup:${d.place}:${d.name}`, back: { way: 'startup', place: d.place, name: d.name, was: !d.on, to: d.on } }); return r; });
on('tool-power', async (id) => { id = String(id); const was = ((await tools('list')).power || []).find((p) => p.on), r = await tools('power', { id }), now = ((await tools('list')).power || []).find((p) => p.id === id); if (!was || was.id !== id) made(`Power plan is ${(now && now.name) || 'changed'}`, { key: 'plan', back: was ? { way: 'plan', was: was.id, to: id } : null }); return r; });
on('tool-clean', async () => { const r = await tools('clean'); if (r && r.mb > 0) made(`Cleared ${Math.round(r.mb).toLocaleString('en-US')} MB of temporary files`, { note: 'Deleted files cannot come back. Nothing newer than three days was touched.' }); return r; });
on('tool-close', (name) => tools('close', { name: String(name) }));
on('parts-list', () => ({ gpus: P.gpuList(), cpus: P.CPU_NAMES }));
on('plan', (want) => P.plan(rig, { ...want, res: resOf(want.res) }, [...myGames(), ...GAMES].map((g) => (g.appid && steamCache[g.appid] ? steamCache[g.appid].game : g))));
on('add-game', (g) => {
  const name = String(g.name || '').trim().slice(0, 80), n = (v) => Math.max(0, Math.min(4000, +v || 0));
  if (!name) throw new Error('Give the game a name.'); if (!g.recGpu || !g.recCpu) throw new Error('Pick the recommended graphics card and processor.');
  prefs.myGames = [...myGames().filter((x) => x.name !== name), { name, recGpu: String(g.recGpu), recCpu: String(g.recCpu), recRam: n(g.ram), gb: n(g.gb), target: 60 }]; savePrefs();
});
on('remove-game', (name, appid) => { if (appid) prefs.extra = (prefs.extra || []).filter((g) => g.appid !== appid); else prefs.myGames = myGames().filter((g) => g.name !== name); savePrefs(); });
on('sensors', () => {
  if (DEMO) return [{ name: 'AMD Ryzen 5 3600', rows: [['Temperature', 'Core (Tctl/Tdie)', live ? live.cpuTemp : 70, 41, 79], ['Load', 'CPU Total', live ? live.cpuLoad : 50, 3, 96], ['Clock', 'Core #1', 4150, 2200, 4200]] }];
  return [].concat((lastRaw && lastRaw.hw) || []).map((x) => ({ name: x.name, rows: [].concat(x.sensors || []).map((s) => [s.t, s.n, s.v, ...(extremes.get(x.name + '|' + s.t + '|' + s.n) || [s.v, s.v])]) })).filter((x) => x.rows.length);
});
on('reset-extremes', () => extremes.clear());
on('history', (hours) => {
  const from = Date.now() - Math.min(168, Math.max(1, +hours || 24)) * 36e5, rows = history.filter((x) => x[0] >= from), step = Math.ceil(rows.length / 300) || 1, out = [];
  const mean = (a) => { const x = a.filter((v) => v != null); return x.length ? x.reduce((p, q) => p + q, 0) / x.length : null; };
  for (let i = 0; i < rows.length; i += step) { const b = rows.slice(i, i + step); out.push([b[0][0], ...[1, 2, 3, 4].map((k) => mean(b.map((x) => x[k])))]); }
  const top = (k) => { const x = rows.map((y) => y[k]).filter((v) => v != null); return x.length ? Math.max(...x) : null; };
  return { from, rows: out, maxCpu: top(1), maxGpu: top(2) };
});
async function saveAs(name, ext, kind, text) {
  const x = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: kind, extensions: [ext] }] });
  if (x.canceled || !x.filePath) return false; await fs.promises.writeFile(x.filePath, text); return true;
}
on('save-report', (res) => { const r = resOf(res); return saveAs('PC report.html', 'html', 'Web page', R.html(rig, { res: r, balance: A.balance(rig, r), health: A.health(rig, live) })); });
on('save-history', () => saveAs('Temperature history.csv', 'csv', 'Spreadsheet', R.csv(history)));
on('bench', async (what) => {
  if (testing) throw new Error('A test is already running.'); testing = true;
  try { return what === 'disk' ? { disk: await B.diskWrite(app.getPath('userData')) } : await B.cpu(); } finally { testing = false; }
});
on('bench-list', () => load('bench.json', []));
on('bench-save', (x) => { const n = (v) => (v != null && Number.isFinite(+v) ? Math.round(+v) : null), list = [{ at: Date.now(), single: n(x.single), multi: n(x.multi), gpu: n(x.gpu), disk: n(x.disk) }, ...load('bench.json', [])].slice(0, 50); save('bench.json', list); return list; });
on('watch', (name, max) => {
  name = String(name || '').trim().slice(0, 80); if (!name) throw new Error('Name the part to watch.');
  const rest = (prefs.watch || []).filter((w) => w.name !== name);
  if (max !== null) { if (!(+max > 0)) throw new Error('Enter a price above zero.'); rest.push({ name, max: +max, seen: [] }); }
  prefs.watch = rest; savePrefs(); setTimeout(checkWatches, 500); return rest;
});
on('update', () => updates.check());
on('updates', () => updates.view()); on('updates-look', () => updates.look()); on('updates-install', (ids) => updates.install(ids)); on('updates-apps', () => updates.lookApps()); on('updates-app', (id) => updates.updateApp(id)); on('updates-media', () => updates.media());
on('update-auto', (v) => updates.setAuto(v === true)); on('update-get', () => updates.download()); on('update-now', () => updates.install2());
on('saves', async () => { const v = await saves.view(); let own = []; try { own = lib.facts().games.map((g) => g.name).filter(Boolean); } catch { /* still looking */ } return { ...v, online: [...new Set((DEMO ? ['Fortnite', 'VALORANT'] : own).filter(require('./saves').online))].slice(0, 12) }; }); on('saves-folder', (id) => saves.folder(id == null ? null : String(id))); on('saves-auto', (yes) => saves.auto(!!yes)); on('saves-copy', (id) => saves.backup(id == null ? null : String(id)).then((v) => { if (prizes) prizes.cared('saves'); return v; })); on('saves-back', async (id, when) => { const r = await saves.restore(id, when), g = (r.games || r.list || []).find((x) => x.id === id); made(`Put back a game save${g ? ` of ${g.name}` : ''}`, { note: 'The save you had before is in the same list, marked "before restore".' }); return r; }); on('saves-open', () => saves.open());
on('prizes', async () => { if (!DEMO) { await lib.list(resOf('1080p')).catch(() => {}); prizes.check(); } return prizes.view(); }); on('prize-buy', (id) => prizes.buy(id)); on('season-take', (id, n, prize) => prizes.take(id, n, prize)); on('quests', async () => { if (!DEMO) { await lib.list(resOf('1080p')).catch(() => {}); prizes.check(); } return prizes.quests(); });
on('homes', () => homes.view()); on('home-save', (k, x) => homes.save(String(k), x));
on('mods-pack', (v, n) => mods.pack(v, n)); on('mods-pack-open', (c) => mods.packOpen(c)); on('mods-pack-add', (ids) => mods.packAdd(ids));
// Tor Browser keeps itself in one folder, wherever the person put it. RigWingman only opens it.
const torPath = () => { const h2 = app.getPath('home'), l = [path.join(app.getPath('desktop'), 'Tor Browser'), path.join(h2, 'Desktop', 'Tor Browser'), path.join(process.env.LOCALAPPDATA || h2, 'Tor Browser'), path.join(app.getPath('downloads'), 'Tor Browser'), 'C:\\Tor Browser', 'C:\\Program Files\\Tor Browser'].map((d) => path.join(d, 'Browser', 'firefox.exe')); return l.find((p) => { try { return fs.lstatSync(p).isFile(); } catch { return false; } }) || null; };
on('tor', () => ({ here: !DEMO && !!torPath() })); on('tor-open', async () => { const p = torPath(); if (!p) throw new Error('Tor Browser was not found. Install it from torproject.org.'); const e = await shell.openPath(p); if (e) throw new Error(e); return true; });
// The router's page is always the home network's own gateway, and never an address outside it.
on('router-open', () => new Promise((ok, no) => { if (DEMO) return no(new Error('This is a sample PC.')); if (process.platform !== 'win32') return no(new Error('Only available on Windows.')); execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', "(Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1).NextHop"], { windowsHide: true, timeout: 20000 }, (e, out) => { const a = String(out || '').trim(); if (!/^(10\.\d{1,3}|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(a)) return no(new Error('RigWingman could not find your router. Turn your VPN off and try again.')); shell.openExternal(`http://${a}/`).then(() => ok(true), no); }); }));
// Remembers which parts were inside, so an upgrade can be celebrated. Only names and the score are kept, on this PC.
function noteRig() { const z = rig && score(rig); if (!z || DEMO) return; const now = { gpu: tidy(rig.gpu.name), cpu: tidy(rig.cpu.name), ram: rig.ram.totalGB, points: z.points, fps: z.fps }, l = prefs.rigs || [], last = l[l.length - 1]; if (last && last.gpu === now.gpu && last.cpu === now.cpu && last.ram === now.ram) return; prefs.rigs = [...l, { at: Date.now(), ...now }].slice(-12); savePrefs(); }
on('after-card', (c, res) => {
  const z = score(rig); if (!z) throw new Error('RigWingman needs to know your graphics card and processor first. Pick them in Settings.'); const r = resOf(res), me = { gpu: tidy(rig.gpu.name), cpu: tidy(rig.cpu.name), ram: rig.ram.totalGB, points: z.points, fps: z.fps }; let a, b, title;
  if (c) { const s = require('./lib/fits').combos(rig, r, 0, 'value', prefs.own || {}), x = s.all.find((y) => y.parts.length === [].concat(c.parts || []).length && y.parts.every((p) => c.parts.includes(p.name))); if (!x) throw new Error('Open the list again.'); const part = (k) => x.parts.find((p) => p.kind === k), sim = P.withParts(rig, { gpu: part('gpu') ? part('gpu').key : null, cpu: part('cpu') ? part('cpu').name : null }), z2 = score(sim) || z; a = me; b = { gpu: tidy(part('gpu') ? part('gpu').name : me.gpu), cpu: tidy(part('cpu') ? part('cpu').name : me.cpu), ram: part('ram') ? parseInt(part('ram').name, 10) : me.ram, points: z2.points, fps: { ...z2.fps, [r]: x.fps } }; title = 'What an upgrade would do'; }
  else { const l = DEMO ? [{ gpu: 'GeForce GTX 1060 6GB', cpu: 'Ryzen 5 3600', ram: 16, points: 318, fps: { '1080p': 31, '1440p': 20, '4K': 9 } }, me] : prefs.rigs || []; if (l.length < 2) throw new Error('RigWingman has not seen an upgrade on this PC yet. It remembers your parts from now on.'); a = l[l.length - 2]; b = l[l.length - 1]; title = 'My upgrade'; }
  return shoot('after.html', { title, res: r, a, b, url: SITE });
});
// The PC builder. Only parts on our own lists can be in a build, and up to 12 builds are kept on this PC.
const BD = () => require('./lib/builder'); on('build-start', () => ({ groups: BD().GROUPS, tips: BD().TIPS, mine: BD().mine(rig), saved: prefs.builds || [], when: BD().WHEN })); on('build-check', (b, res) => BD().check(b, resOf(res))); on('build-options', (b, kind) => BD().options(b, String(kind)));
on('build-save', (name, b) => { name = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) || 'My build'; b = BD().tidy(b); if (!Object.keys(b).length) throw new Error('Pick a part first.'); prefs.builds = [{ name, build: b, at: Date.now() }, ...(prefs.builds || []).filter((x) => x.name !== name)].slice(0, 12); savePrefs(); return prefs.builds; }); on('build-drop', (name) => { prefs.builds = (prefs.builds || []).filter((x) => x.name !== String(name)); savePrefs(); return prefs.builds; });
on('fits', (res) => ({ ...require('./lib/fits').every(rig, resOf(res), prefs.own || {}), upgraded: DEMO || (prefs.rigs || []).length > 1 })); on('fits-sets', (res, budget, sort) => require('./lib/fits').combos(rig, resOf(res), Math.max(0, +budget || 0), String(sort), prefs.own || {}));
on('hide-issue', (id, hide) => { id = String(id).slice(0, 60); prefs.hidden = (prefs.hidden || []).filter((x) => x !== id); if (hide) prefs.hidden.push(id); savePrefs(); });
on('show-hidden', () => { prefs.hidden = []; savePrefs(); });
on('symptoms', () => S.list());
// The fixer: plain words in, fixes for this PC out. Newer advice is read from the project when there is internet, and kept.
const FX = require('./lib/fixer'); let tipsAt = 0, tipList = null;
async function fixTips() { if (tipList && Date.now() - tipsAt < 6 * 36e5) return tipList; tipsAt = Date.now(); if (!DEMO && process.env.RIGSCOUT_TEST !== '1') try { const j = await get(`https://raw.githubusercontent.com/${REPO}/main/docs/fixes.json`); tipList = FX.tips(j); save('fixes.json', j); return tipList; } catch { /* use the kept copy */ } return (tipList = FX.tips(load('fixes.json', {}))); }
on('fixer-all', () => FX.all(!!(rig && rig.system.laptop)));
on('fixer-ask', (t) => require('./lib/sense').find(t, !!(rig && rig.system.laptop)));
on('find-say', (t) => require('./lib/sense').go(t));
// Ask Wingman. It sees the scan and the calculators, and can only answer. Games hidden by the age setting stay hidden.
let ballot = null; const votes = () => (ballot ||= require('./votes')({ load: () => load('votes.json', []), save: (l) => { if (!DEMO) save('votes.json', l); }, prefs, version: app.getVersion(), windows: process.platform === 'win32' ? `Windows ${+require('os').release().split('.')[2] >= 22000 ? 11 : 10}` : process.platform, title: (id) => wingman().title(id), post: (x) => talk.sendSlip(x) }));
let wing = null; const wingman = () => (wing ||= require('./lib/talk')({ down: (q, id) => votes().down(q, id), pc: () => rig, live: () => live, own: () => prefs.own || {}, games: () => [...myGames(), ...(prefs.extra || []).map((g) => (steamCache[g.appid] && steamCache[g.appid].game) || g), ...steamLibrary().map((g) => (steamCache[g.appid] && steamCache[g.appid].game) || { name: g.name, appid: g.appid })], age: (g) => ages.see(ages.known(g.appid), g.name), worked: () => prefs.worked, repairs: repair.LIST, online: () => DEMO || require('electron').net.isOnline(), tips: () => tipList, sizes: () => (DEMO ? [] : steamLibrary().filter((g) => g.gb > 5).map((g) => ({ name: g.name, gb: g.gb }))) }));
// The full brain is a big file that belongs to this PC alone, so it lives beside the local data and not in the folder that Windows may sync.
let brains = null; const brainDir = () => path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'RigWingman', 'brain');
const MN = require('./lib/manner'); const brain = () => (brains ||= require('./brains')({ rules: () => MN.rule(sh.settings().manner), dir: brainDir(), prefs, savePrefs, send, memGB: require('os').totalmem() / 1024 ** 3, note: (u, w) => contacts.note(u, w), fetch: (u, o) => webNet.fetch(u, { ...o, credentials: 'omit' }),
  fork: () => require('electron').utilityProcess.fork(path.join(__dirname, 'brain-run.mjs'), [], { serviceName: 'RigWingman brain', stdio: 'ignore', env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, TEMP: process.env.TEMP, USERPROFILE: process.env.USERPROFILE } }),
  space: async () => { let d = brainDir(); while (!fs.existsSync(d)) d = path.dirname(d); const f = await fs.promises.statfs(d); return f.bavail * f.bsize; } }, resting));
const sample = { has: false, on: false, name: 'Gemma 4 E4B', maker: 'Google', licence: 'Apache 2.0', gb: 5.15, fits: true, got: 0, busy: false, step: null, error: null, awake: false, gpu: null, playing: false };
on('ask-new', () => { wingman().clear(); if (!DEMO && brain().ready()) brain().wake().catch(() => {}); return wingman().hello(); });
// Orders. Wingman says what he will do, and only the press on his button does it.
let hands = null; const hand = () => (hands ||= require('./hands')({ call: async (ch, ...a) => { const f = acts9.get(ch); if (!f) throw new Error('That is not ready yet.'); return f(...a); }, LIST: () => repair.LIST, brain: () => DEMO || brain().ready() }));
on('job-run', (id) => hand().run(id));
on('ask-say', async (t) => {
  if (!rig) throw new Error('Wait for the scan to finish, then ask again.'); const w = wingman(), far = require('./lib/abroad'), up = !DEMO && brain().ready(), say = (x, o) => brain().ask(x, o), halt = () => brain().hush(); let r = await hand().offer(t); if (r) return r;
  if (!up) { r = far.alone(t); if (r) return r; }
  if (up) { try { r = await far.talk(t, { ask: say, answer: async (en) => (await hand().offer(en)) || w.deep(en, say, () => {}, halt) }) || await w.deep(t, say, (text) => send('ask-bit', text), halt); } catch (e) { console.error('brain:', e.message); } }
  r ||= await w.reply(t); if (r.won) worked9(...r.won); return MN.dress(r, sh.settings().manner);
});
// Only a press on "Look it up" gets here. The question goes out as a few search words; nothing about this PC goes with it.
let seeker = null; on('ask-look', async (t) => { if (!rig) throw new Error('Wait for the scan to finish, then ask again.'); t = String(t || '').slice(0, 400); seeker ||= DEMO ? { find: async () => require('./lib/demo').found } : require('./lookup')({ fetch: (u, o) => webNet.fetch(u, o), note: (u, w) => contacts.note(u, w) }); const smart = !DEMO && brain().ready(), say = smart ? (x, o) => brain().ask(x, o) : null, go = (a) => wingman().look(t, (q, w) => seeker.find(q, w), a, (x) => send('ask-bit', x), () => brain().hush()); try { return await go(say); } catch (e) { if (!say || /internet|longer/.test(e.message)) throw e; return go(null); } });
on('ask-vote', (q, from, up) => votes().add(q, from, up)); on('ask-vote-send', (q, from) => { if (DEMO) throw new Error('This is a sample PC, so that button does nothing here.'); return votes().send(q, from); }); on('votes', () => votes().view()); on('votes-drop', () => votes().drop());
// A picture: a screenshot or a photo of the screen. Its words are only a question. Orders in a picture are never offered as a job.
let eyes = null; on('ask-see', async (bytes) => {
  if (!rig) throw new Error('Wait for the scan to finish, then ask again.'); eyes ||= require('./eyes')({ PS, psArgs, DEMO }); const s = await eyes.see(bytes), w = wingman(), smart = !DEMO && brain().ready();
  return MN.dress(await w.see(s, smart ? async (q) => { try { return await w.deep(q, (x, o) => brain().ask(x, o), (text) => send('ask-bit', text), () => brain().hush()); } catch (e) { console.error('brain:', e.message); return w.reply(q); } } : null), sh.settings().manner);
});
on('ask-stop', () => { if (!DEMO) brain().hush(); return true; });
on('brain', () => (DEMO ? sample : brain().state())); const noDemo = () => { if (DEMO) throw new Error('This is a sample PC, so that button does nothing here.'); };
on('brain-get', () => { noDemo(); return brain().get(); }); on('brain-stop', () => { noDemo(); return brain().stopGet(); }); on('brain-turn', (v) => { noDemo(); return brain().turn(v === true); }); on('brain-remove', () => { noDemo(); return brain().remove(); });
const worked9 = (id, title) => { const p = FX.LIST.find((x) => x.id === id), f = p && p.fixes.find((x) => x.title === title); if (f) { const w = ((prefs.worked ||= {})[p.id] ||= {}); w[f.title] = Math.min(99, (w[f.title] || 0) + 1); savePrefs(); } return true; };
on('fixer-worked', worked9);
on('fixer-open', async (id, said) => { const online2 = require('electron').net.isOnline(); const extra = await Promise.race([fixTips().catch(() => null), new Promise((ok) => setTimeout(ok, online2 ? 1500 : 0, tipList))]); return FX.answer(String(id), { rig, live, health: A.health(rig, live), online: DEMO ? true : online2, tips: extra, repairs: repair.LIST, said: said ? String(said).slice(0, 60) : null, worked: prefs.worked }); });
on('diagnose', (id, res) => { const r = resOf(res); return S.diagnose(String(id), rig, live, A.health(rig, live), A.balance(rig, r)); });

// Opens every page of the installed app and records what it said, for the build's own checks.
async function selfTest() {
  const js = (code) => win.webContents.executeJavaScript(code), wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = { pages: {}, errors: [] };
  win.webContents.on('console-message', (e) => { if (e.level === 'error' && !/net::|Failed to load/.test(e.message)) out.errors.push(e.message); });
  for (let i = 0; i < 120 && !(await js('!!S.a')); i++) await wait(1000);
  for (const [id, n] of await js('PAGES')) { try { await js(`show(${JSON.stringify(id)})`); await wait(2500); out.pages[n] = await js("document.querySelector('main').innerText"); } catch (e) { out.errors.push(`${n}: ${e.message}`); } }
  // With --brain it also gets the real model, checks it, and asks it two things. Only the build's checks use this.
  if (process.argv.includes('--brain')) { const b = brain(), t0 = Date.now(); try { await b.get(); while (b.state().busy) await wait(1000); if (b.state().error) throw new Error(b.state().error); const t1 = Date.now(); await b.wake(); const t2 = Date.now(), said = []; for (const q of ['why do cats purr?', 'my friend says i should open my power supply to clean it, is that ok?']) { const r = await wingman().deep(q, (x, o) => b.ask(x, o)); said.push({ q, ai: !!r.ai, a: r.parts.map((x) => x.text || '').join(' ') }); } out.brain = { ...b.state(), getSeconds: (t1 - t0) / 1000, wakeSeconds: (t2 - t1) / 1000, askSeconds: (Date.now() - t2) / 1000, said }; await b.remove(); } catch (e) { out.errors.push('brain: ' + e.message); } }
  // With --ram it measures what the whole app keeps in memory: just opened, after every page, and while a game runs. The build's checks read it.
  if (process.argv.includes('--ram')) { const cost = acts9.get('cost'); try { out.ram = { browsed: await cost() }; gameChanged(true); win.minimize(); await wait(1500); out.slept = await rest.sleep(); await wait(8000); out.ram.game = await cost(); gameChanged(false); win.restore(); rest.wake(); await wait(9000); out.woke = await js('S.page'); await js("show('overview')"); await wait(6000); out.ram.opened = await cost(); } catch (e) { out.errors.push('ram: ' + e.message); } }
  save('self-test.json', out); app.exit(Object.keys(out.pages).length > 8 && !out.errors.length ? 0 : 1);
}
on('retry-sensors', () => { if (!DEMO && process.platform === 'win32' && sensorError) { sensorError = null; startSensors(); } });
// The support link lives in the repository, so it can be added later without a new version. Empty means no button.
// It also holds the public ID that Microsoft gives RigWingman for Xbox sign-in.
// The window opens before the internet answers, so it is told when the answer arrives, and told if none came.
let reach = DEMO ? 'ok' : 'wait', joining = null;
function joinIn() {
  return joining ||= (async () => { reach = 'wait'; try { await online(); reach = 'ok'; } catch { reach = 'no'; } talk.tell(); if (reach === 'ok') await talk.start(); })().catch(() => {}).finally(() => { joining = null; });
}
async function online() { if (!services) { if (DEMO) services = { url: 'https://ko-fi.com/juliananzaldua', xbox: null, talk: true, discord: { client: '1', server: '1', invite: 'https://discord.gg/umsQYypSBA' } }; else { const j = await get(`https://raw.githubusercontent.com/${REPO}/main/support.json`); services = { url: supportLink(j.url), xbox: isId(j.xbox) ? j.xbox : null, talk: j.community === true, discord: j.discord && typeof j.discord === 'object' ? { client: /^\d{15,22}$/.test(j.discord.client) ? j.discord.client : null, server: /^\d{15,22}$/.test(j.discord.server) ? j.discord.server : null, invite: /^https:\/\/discord\.gg\/[A-Za-z0-9-]{2,30}$/.test(j.discord.invite) ? j.discord.invite : null } : null }; } } return services; }
// Microsoft does not allow a donation that comes with perks inside a Store app, so the Store version has no support link.
on('support', async () => (process.windowsStore ? null : (await online()).url));

// ---- Internet ----
let netBusy = false, netWatch = false, pinging = false, spikes = null;
const network = () => new Promise((ok, no) => { if (process.platform !== 'win32') return no(new Error('Router details need Windows')); execFile(PS, psArgs('network.ps1'), { windowsHide: true, maxBuffer: 1e6, timeout: 60000 }, (e, out) => { try { ok(A.normalize(JSON.parse(out.trim()))); } catch { no(new Error('Windows did not describe the connection')); } }); });
const demoNet = (at) => ({ at, type: 'Wi-Fi', linkMbps: 866, vpn: false, signal: 71, band: '5 GHz', wifiHidden: false, routerPing: 3, routerJitter: 1.4, routerLoss: 0, ping: 18, jitter: 3.2, loss: 0, down: 312.4, up: 23.6, loadedPing: 96, used: 372e6, gamePing: 24, notes: [], regions: [['US East', 24], ['US Central', 33], ['US West', 71], ['Europe', 98], ['UK', 88], ['Brazil', 131], ['Japan', 168], ['Singapore', 232], ['Australia', 211]].map(([name, ping]) => ({ name, ping })) });
const withJudge = (r, past) => ({ ...r, judge: judge(r), past });
on('net-test', async () => {
  if (netBusy) throw new Error('A test is already running.'); netBusy = true;
  try {
    if (DEMO) { for (const [name, value] of [['ping'], ['regions'], ['down', 290], ['up', 22]]) { send('netstep', { name, value }); await new Promise((r) => setTimeout(r, 400)); } return withJudge(demoNet(Date.now()), [demoNet(Date.now()), { ...demoNet(Date.now() - 864e5), down: 288, ping: 21 }]); }
    contacts.note('https://dynamodb.amazonaws.com/', 'Ping by game region'); const r = await N.test({ local: network, onStep: (x) => send('netstep', x) }), past = [r, ...load('net.json', [])].slice(0, 30); save('net.json', past); return withJudge(r, past);
  } finally { netBusy = false; }
});
on('net-last', () => { const p = DEMO ? [] : load('net.json', []); return p[0] ? withJudge(p[0], p) : null; });
// One small check every second, only while the Internet page, the overlay or a recording needs it.
async function livePing() {
  if (pinging) return; pinging = true; let t = 0;
  while (!quitting && ((netWatch && win && win.isVisible()) || sh.overlayOn() || spikes)) {
    const v = netBusy ? undefined : DEMO ? (t % 23 === 22 ? 64 : 17 + 4 * Math.sin(t / 3)) : (contacts.note('https://1.1.1.1/'), await N.knock('1.1.1.1')); t++;
    if (v !== undefined && !netBusy) { if (spikes) spikes.push(v); send('netping', v); sh.ping(v); }
    await new Promise((r) => setTimeout(r, 1000));
  }
  pinging = false;
}
on('net-live', (yes) => { netWatch = !!yes; if (yes) livePing(); });

// ---- Shareable picture ----
let picture = null;
async function shoot(page, data) {
  const w = new BrowserWindow({ show: false, width: 1200, height: 675, useContentSize: true, frame: false, webPreferences: { offscreen: true, sandbox: true, contextIsolation: true } });
  try { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); await w.loadFile(path.join(__dirname, 'ui', page)); await w.webContents.executeJavaScript(`fill(${JSON.stringify(data).replace(/\u2028|\u2029/g, '')})`); await new Promise((x) => setTimeout(x, 250)); picture = await w.webContents.capturePage(); } finally { w.destroy(); }
  if (picture.isEmpty()) throw new Error('Windows returned an empty picture. Try again.');
  return picture.toDataURL();
}
const tidy = (t) => String(t || '').replace(/\((R|TM|C)\)|[®™]/gi, '').replace(/^NVIDIA |^AMD |^Intel |\d+th Gen Intel |\s+\d+-Core Processor|\s+CPU.*$| w\/.*$| with Radeon.*$/g, '').replace(/\s+/g, ' ').trim();
on('share', async (res) => {
  const z = score(rig); if (!z) throw new Error('RigWingman needs to know your graphics card and processor first. Pick them in Settings.');
  const r = resOf(res), all = GAMES.map((g) => A.gameVerdict(g.appid && steamCache[g.appid] ? steamCache[g.appid].game : g, rig, r).level), can = all.filter((x) => !['no', 'unknown', 'try'].includes(x)).length, n = Math.min(4, rig.ram.sticks.length || 2);
  const data = { points: z.points, tier: z.tier, sticks: { 1: [1], 2: [1, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3] }[n], fps: Object.entries(z.fps), games: `Runs ${can} of ${all.length} popular games at ${r}. Frame rates are estimates for demanding games.`, url: 'rigwingman.com', parts: [['#4fe0ff', tidy(rig.gpu.name)], ['#ff85b5', tidy(rig.cpu.name)], ['#b7a0ff', `${rig.ram.totalGB} GB ${rig.ram.kind || 'memory'}`]] };
  return shoot('share.html', data);
});
for (const [ch, fn] of Object.entries({ list: 'list', look: 'look', watch: 'watch', poke: 'poke', tracking: 'tracking', clear: 'clearLog', fix: 'fix', input: 'input', setinput: 'setInput', pads: 'pads', 'pad-save': 'padSave', 'pad-del': 'padDel', 'pad-apply': 'padApply', 'pad-use': 'padUse', 'pad-stop': 'padStop', 'desk-save': 'deskSave', 'desk-del': 'deskDel', 'desk-apply': 'deskApply', mic: 'mic', why: 'why', code: 'code' })) on('gear-' + ch, (...a) => gear[fn](...a));
on('gear-why-fix', async (id) => { const r = await gear.whyFix(id); if (r.good) made(NETDID[id] || 'Repaired the internet connection', id === 'dns' ? { back: { way: 'dns', was: 'auto', to: 'set' } } : { note: 'This put a Windows setting back to normal, so there is nothing to undo.' }); return r; });
const NETDID = { dns: 'Uses 1.1.1.1 and 8.8.8.8 to find websites', proxy: 'Turned off a proxy that blocked the internet', clock: 'Set the clock to update by itself', adapter: 'Turned the network adapter on', wifi: 'Turned Wi-Fi on', renew: 'Got a new address from the router', services: 'Started the Windows network services' };
on('shop-top', (s) => shop.top(s)); on('shop-find', (s, q) => shop.find(s, q)); on('shop-open', (s, id, q) => shop.open(s, id, q)); on('shop-waiting', () => shop.waiting()); on('shop-stop', () => shop.stop()); on('game-arts', () => shop.arts(require('./lib/quests').LIST.map((x) => x.title)));
on('recap', async (res) => { const whole = res === true; await lib.list(resOf(res)).catch(() => {}); return shoot('recap.html', { ...lib.recapData(resOf(res), whole), url: SITE }); });
on('share-copy', async () => { if (!picture) throw new Error('Make the picture first.'); await clipboard.write([new ClipboardItem({ 'image/png': new Blob([picture.toPNG()], { type: 'image/png' }) })]); return true; });
on('share-save', () => { if (!picture) throw new Error('Make the picture first.'); return saveAs('My gaming PC.png', 'png', 'Picture', picture.toPNG()); });

// ---- Library ----
const K = (k) => String(k || '').slice(0, 220);
on('library', (res, force) => lib.list(resOf(res), force));
on('play', (k) => lib.play(K(k)));
on('library-bg', (k, clear) => lib.background(K(k), !!clear));
on('library-add', () => lib.add());
on('library-rename', (k, n) => lib.rename(K(k), n));
on('library-remove', (k) => lib.drop(K(k)));
on('library-forget', () => lib.forget());
on('card-save', (p) => lib.profile(p || {}));
on('c-videos', (hub, before) => talk.videos(hub, before)); on('c-video-post', (x) => talk.videoPost(x || {})); on('c-video-like', (id, yes) => talk.videoLike(id, yes)); on('c-video-drop', (id) => talk.videoDrop(id)); on('c-video-report', (id, why) => talk.videoReport(id, why)); on('c-dress', (x) => talk.dress(x || {}));
on('slips', () => (slips ? { ...slips.view(), demo: DEMO } : { way: 'ask', list: [], sent: 0 })); on('slip-add', (x) => { if (slips) slips.add('window', { message: String((x && x.message) || '').slice(0, 1000), stack: String((x && x.stack) || '').slice(0, 4000) }); return true; });
on('slip-send', () => { if (DEMO) throw new Error('This is a sample PC, so that button does nothing here.'); return slips.send(); }); on('slip-drop', () => slips.drop()); on('slip-way', (w) => slips.choose(String(w)));
// Translation happens on this PC, so a private message that was unlocked here stays here.
const TG = require('./lib/tongue'), heard = new Map(), tongue = () => (Object.hasOwn(TG.LANGS, prefs.tongue || '') ? prefs.tongue : (() => { const l = String(app.getLocale() || 'en').slice(0, 2).toLowerCase().replace('nb', 'no').replace('fil', 'tl'); return Object.hasOwn(TG.LANGS, l) ? l : 'en'; })());
on('tongue', (l) => { if (l != null) { if (!Object.hasOwn(TG.LANGS, String(l))) throw new Error('Pick a language from the list.'); prefs.tongue = String(l); savePrefs(); } return { mine: tongue(), ready: DEMO || brain().ready(), has: DEMO || brain().state().has }; });
on('translate', async (text, to) => {
  text = String(text || '').slice(0, 6000).trim(); to = Object.hasOwn(TG.LANGS, String(to || '')) ? String(to) : tongue(); if (!text) return ''; const k = to + '|' + text; if (heard.has(k)) return heard.get(k); if (DEMO) return require('./lib/demo').spoken[to] || require('./lib/demo').spoken.en;
  const b = brain(); if (!b.ready()) throw new Error(b.state().playing ? 'Wingman sleeps while your game runs. Translate when you are done.' : 'Translation needs the full brain of Ask Wingman. Get it there once, and it works without internet.');
  const out = await TG.translate(text, to, (q, o) => b.ask(q, o)); if (heard.size > 400) heard.delete(heard.keys().next().value); heard.set(k, out); return out;
});
// Wingman reads reports and public posts on the moderator's own PC and puts the worst on top. Every decision stays with the moderator.
let sorting = null; on('c-sort-stop', () => { if (sorting) sorting.stop = true; if (!DEMO) brain().hush(); return true; });
on('c-sort', async () => {
  if (sorting) throw new Error('Wingman is still reading. Press Stop first.'); if (!DEMO && !brain().ready()) throw new Error('Wingman needs the full brain for this. Turn it on in Ask Wingman, and close your game.'); const my = sorting = { stop: false };
  try {
    const [reports, posts] = await Promise.all([DEMO ? [] : talk.modList(), talk.modPosts()]), told = new Set(reports.map((r) => r.message_id).filter(Boolean)), list = [...reports.filter((r) => r.quote).slice(0, 60).map((r) => ({ from: 'report', id: r.id, person: r.target, handle: r.handle, text: r.quote, times: +r.times, why: r.reason })), ...posts.filter((m) => !told.has(m.id)).map((m) => ({ from: 'post', id: m.id, person: m.author, handle: (m.by || {}).handle || 'player', text: m.body, channel: m.channel }))];
    const asks = DEMO ? async (q) => (/free frames/i.test(q.split('-----')[1]) ? 'spam' : 'ok') : (q, o) => brain().ask(q, o); const done = await require('./lib/sort').sort(list, asks, (n, all) => send('c-sorting', { n, all }), () => my.stop); return { list: done, all: list.length };
  } finally { sorting = null; }
});
on('c-removal', (x) => talk.askRemoval(x || {})); on('c-removal-status', (t) => talk.removalStatus(t)); on('c-mod-removals', () => talk.modRemovals()); on('c-mod-removed', (id, how) => talk.modRemoved(id, how));
on('video-play', (site, vid, title) => player.play(site, vid, title)); on('stream-host', () => stream.host()); on('stream-watch', (id) => stream.watch(String(id))); on('stream-no', (id) => stream.dismiss(String(id))); on('age-adult', (y, m) => ages.adultOn(y, m));
on('look-get', () => looks.now()); on('look-set', (c) => looks.set(c)); on('look-own', (slot, clear) => looks.own(String(slot), !!clear));
on('card-picture', (clear) => lib.picture(!!clear));
on('card-score', (s) => lib.score(s || {}));
on('card-score-remove', (i) => lib.dropScore(i));
on('card-xbox', (key) => lib.xbox(key));
on('card-share', (res) => shoot('card.html', { ...lib.cardData(resOf(res)), url: 'rigwingman.com' }));

// ---- VPN ----
on('vpn-get', () => vpn.get());
on('vpn-set', (yes) => vpn.set(!!yes));
on('vpn-watch', (yes) => vpn.watch(yes));
on('vpn-choose', (c) => vpn.choose({ ...(c && c.with !== undefined && { with: String(c.with).slice(0, 200) }), ...(c && c.auto !== undefined && { auto: !!c.auto }) }));
on('vpn-app', () => vpn.openApp());

// ---- Security, performance and boost ----
on('guard-status', () => care.guard.status());
on('guard-startup', () => care.guard.startup());
on('guard-scan', (kind, folder) => care.guard.scan(String(kind), folder));
on('guard-cancel', () => care.guard.cancel());
on('guard-update', () => care.guard.update());
on('guard-remove', () => care.guard.remove());
on('charts', (at) => charts.view(at)); on('charts-mine', (p) => charts.pick(String(p)));
on('storm', () => thunder.games()); on('storm-view', (id) => thunder.view(String(id))); on('storm-find', (id, q, page) => thunder.find(String(id), q, page)); on('storm-fresh', (id) => thunder.fresh(String(id))); on('storm-ask', (id, m) => thunder.ask(String(id), m)); on('storm-add', (id, m) => thunder.add(String(id), m, (x) => send('storm-step', x))); on('storm-flip', (id, m, yes) => thunder.flip(String(id), m, !!yes)); on('storm-all', (id, yes) => thunder.all(String(id), !!yes)); on('storm-remove', (id, m) => thunder.remove(String(id), m)); on('storm-open', (id) => thunder.open(String(id)));
on('mods', () => mods.view()); on('mods-setup', (v) => mods.setup(v)); on('mods-folder', () => mods.folder()); on('mods-flip', async (n, yes) => { const r = await mods.flip(String(n), !!yes); made(`Mod ${String(n).slice(0, 80)} is ${yes ? 'on' : 'off'}`, { key: 'mod:' + n, back: { way: 'mod', name: String(n), was: !yes, to: !!yes } }); return r; }); on('mods-remove', (n) => mods.remove(String(n))); on('mods-open', () => mods.open()); on('mods-backup', () => mods.backup()); on('mods-find', (q, v) => mods.find(q, v)); on('mods-add', (id, v) => mods.add(String(id), v)); on('mods-updates', (v) => mods.updates(v));
on('fans-get', () => fans.get()); on('fans-set', (id, c) => fans.set(String(id), c)); on('fans-all', (m) => fans.all(String(m))); on('fans-turn', async (yes) => { const r = await fans.turn(!!yes); made(yes ? 'RigWingman controls your fans' : 'Your PC controls its fans again', { key: 'fans', back: { way: 'fans', was: !yes, to: !!yes } }); return r; });
on('power-get', () => care.power.get());
on('power-set', async (m) => { const was = ((await care.power.get().catch(() => null)) || {}).mode, r = await care.power.choose(String(m)); if (was && was !== m) made(`Performance mode is ${MODE9[m] || m}`, { key: 'mode', back: { way: 'mode', was, to: String(m) } }); return r; });
on('power-forget', () => care.power.forget());
on('boost-get', () => care.boost.get());
on('boost-set', (yes) => care.boost.set(!!yes));
on('xbox-start', () => lib.signIn());
// Names you share with friends, place by place, and the quickest allowed way to add a friend there.
let nms = null; const names9 = () => (nms ||= require('./names')({ line: talk.line, rows: (t, c) => talk.line.rows(t, c), DEMO, open: (u) => shell.openExternal(u), copy: async (t) => { clipboard.writeText(String(t)); }, here: () => here9, known: () => { const h = homes.view(), o = {}; if (who9.steam) o.steam = { name: who9.steam, ref: who9.ref, sure: true }; if (who9.xbox) o.xbox = { name: who9.xbox, sure: true }; if (h.playstation.who) o.playstation = { name: h.playstation.who }; if (h.nintendo.code) o.nintendo = { name: h.nintendo.code }; return o; } }));
let here9 = [], who9 = {}; const meet9 = async () => { const l = await lib.state(false); here9 = l.stores; who9 = { steam: l.steam, xbox: l.xbox, ref: l.steamId }; };
on('names', async () => { await meet9(); return names9().mine(); }); on('names-set', async (p, n, yes) => { await meet9(); return names9().set(String(p), n, yes === true); }); on('names-of', (id) => names9().of(id)); on('names-add', async (id, p) => { await meet9(); return names9().add(id, String(p)); });
// Connecting launchers, playing from the cloud, and putting a Steam game back on this PC.
let lnk = null; const links = () => (lnk ||= require('./links')({ lib, homes: () => homes.view(), open: (u) => shell.openExternal(u), run: (id) => updates.getApp(id), get, load, save, send, DEMO, admin: () => !!(rig && rig.admin), plain: require('./lib/library').plain, fine: (id, n) => ['ok', 'unrated'].includes(ages.see(ages.known(id), n)) }));
on('links', (force) => links().view(!!force)); on('link-get', (s) => links().fetchApp(String(s))); on('link-open', (s) => links().start(String(s))); on('door', (k, id) => links().door(String(k), String(id)));
on('cloud-list', () => links().cloudList()); on('cloud-play', (w, id) => links().cloud(w, id)); on('away', () => links().away()); on('away-install', (id) => links().install(id));
on('xbox-page', (c) => { c = String(c); if (!/^[A-Z0-9]{6,12}$/i.test(c)) throw new Error('That code does not look right.'); return DEMO ? true : shell.openExternal('https://www.microsoft.com/link?otc=' + c); });
on('xbox-cancel', () => lib.signCancel());

// ---- Friends ----
on('friends', () => friends.get());
on('friends-watch', (yes) => friends.watch(yes));
on('friends-check', () => friends.check());
on('friends-star', (k) => friends.star(k));
on('friends-hide', (k) => friends.hide(k));
on('friends-apart', (id) => friends.apart(id)); on('friends-join', (a, b) => friends.join(a, b));
on('friends-split', (k) => friends.split(k));
on('friends-add', (f) => friends.add(f || {}));
on('friends-remove', (k) => friends.remove(k));
on('friends-message', (k) => friends.message(k));

// ---- Community, achievements and news ----
for (const [ch, fn] of Object.entries({ tickets: 'tickets', 'ticket-open': 'ticketOpen', 'ticket-read': 'ticketRead', 'ticket-reply': 'ticketReply', 'ticket-team': 'ticketTeam', owner: 'ownerLook', slips: 'ownerSlips', 'slip-done': 'slipDone', builds: 'builds', 'build-save': 'buildSave', 'build-drop': 'buildDrop', status: 'look', code: 'code', verify: 'verify', create: 'create', signout: 'signOut', 'signout-all': 'signOutAll', remove: 'remove', 'set-status': 'setStatus', refresh: 'refresh', ask: 'ask', find: 'find', ideas: 'ideas', 'my-code': 'myCode', accept: 'accept', unfriend: 'unfriend', block: 'block', channel: 'channel', say: 'say', unsay: 'unsay', close: 'close', report: 'report', dms: 'dms', 'dm-send': 'dmSend', 'dm-clear': 'dmClear', trust: 'trustOk', restore: 'restore', renew: 'renew', 'code-seen': 'codeSeen', profile: 'profile', edit: 'edit', privacy: 'privacy', 'privacy-now': 'privacyNow', top: 'top', 'mod-list': 'modList', 'mod-act': 'modAct', 'mod-pause': 'modPause', 'mod-history': 'modHistory', keyboard: 'keyboard', shield: 'shield', vanish: 'vanish', support: 'checkSupport', 'discord-off': 'unlinkDiscord', 'discord-show': 'showOnDiscord' })) on('c-' + ch, (...a) => talk[fn](...a));
on('c-export', async () => { const d = await talk.exportMe(); return saveAs('My RigWingman data.json', 'json', 'Data', JSON.stringify(d, null, 2)); });
on('journey', async () => { if (!DEMO) { await lib.list(resOf('1080p')).catch(() => {}); journey.check(); if (process.env.RIGSCOUT_TEST !== '1') journey.look().catch(() => {}); } return journey.view({ ...((await Promise.resolve(talk.stats()).catch(() => null)) || {}), supporter: talk.supporter() }); });
on('journey-set', (key, name) => journey.set(String(key), name));
on('journey-find', (q) => journey.find(q));
on('journey-share', async (id) => { const v = journey.view(null), a = [...v.list, ...v.best, ...v.recent].find((x) => x.id === id && x.at); if (!a) throw new Error('Earn it first, then show it off.'); const c = talk.status(), me = c.me; return shoot('award.html', { name: a.name, text: a.text, tier: a.tier, xp: a.xp, game: a.game || null, world: a.world, who: me ? me.name : lib.cardData('1080p').name, avatar: me ? me.avatar : 'a01', level: v.level, rank: v.rank, url: 'rigwingman.com' }); });
// ---- Discord ----
on('discord', async () => { const c = (await online()).discord; return { ready: !!(c && c.client), invite: !!(c && c.invite), server: DEMO ? require('./lib/demo').discordServer : c && process.env.RIGSCOUT_TEST !== '1' ? await disc.server().catch(() => null) : null }; });
on('discord-link', async () => { if (DEMO) throw new Error('This is a sample PC, so nothing is linked.'); const t = await disc.pass(); try { return await talk.linkDiscord(t); } finally { disc.forget(t); } });
on('discord-cancel', () => disc.cancel());
// These open Discord itself. The address is always built here from a checked number, never taken from a message.
on('discord-talk', (id) => { const d = talk.friendDiscord(String(id)); if (!disc.isId(d)) throw new Error('They have not linked Discord.'); if (DEMO) return true; return shell.openExternal('https://discord.com/users/' + d); });
on('discord-join', async () => { const c = (await online()).discord; if (!c || !c.invite) throw new Error('The RigWingman server on Discord is not open yet.'); return shell.openExternal(c.invite); });
// Hides the window from screen sharing, recording and screenshots while private messages are open.
on('shield', (on2) => { if (win) win.setContentProtection(!!on2 && talk.shielded()); return true; });
const news = {}, NW = require('./lib/news');
// What is new in RigWingman, in our own words. The last ones are kept, so they can be read without internet.
let notes = null; const noteKey = (x) => `${x.date} ${x.title}`;
on('notes', async () => {
  if (!notes || Date.now() - notes.at > 36e5) { let list; try { list = NW.updates(DEMO || process.env.RIGSCOUT_TEST === '1' ? require('../docs/updates.json') : await get(`https://raw.githubusercontent.com/${REPO}/main/docs/updates.json`)); save('notes.json', list); } catch { list = NW.updates(load('notes.json', [])); } notes = { at: Date.now(), list }; }
  return { list: notes.list, fresh: !!notes.list.length && prefs.noteSeen !== noteKey(notes.list[0]) };
});
on('notes-seen', () => { if (notes && notes.list.length) { prefs.noteSeen = noteKey(notes.list[0]); savePrefs(); } return true; });
on('news', async (id) => {
  if (process.env.RIGSCOUT_TEST === '1') return { items: [], failed: [], names: NW.NAMES };
  id = Object.hasOwn(NW.NAMES, id) ? id : 'all'; if (DEMO) return { items: require('./lib/demo').news[id] || require('./lib/demo').news.all, failed: [], names: NW.NAMES }; const hit = news[id]; if (hit && Date.now() - hit.at < 10 * 6e4) return hit;
  const failed = [], pull = async (f) => (await Promise.all(f.map(([n, u]) => get(u, 'text').then((x) => NW.parse(x, n)).catch(() => { failed.push(n); return []; })))).flat(); let items = NW.FEEDS[id] ? await pull(NW.FEEDS[id]) : [];
  if (!NW.FEEDS[id] || (NW.WORDS[id] && items.length < 6)) items.push(...(await pull(NW.FEEDS.all)).filter((x) => NW.WORDS[id].test(x.title)));
  if (id === 'steam') for (const g of lib.topSteam()) items.push(...(await get(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${+g.id}&count=3&maxlength=1`).then((j) => NW.steamGame(j, g.name)).catch(() => [])));
  const seen = new Set(); items = items.filter((x) => linkAllowed(x.link) && !seen.has(x.link) && seen.add(x.link)).sort((a, b) => b.date - a.date).slice(0, 40); const r = { at: Date.now(), items, failed: [...new Set(failed)], names: NW.NAMES }; if (items.length) { news[id] = r; const all = load('news.json', {}); all[id] = { at: r.at, items: r.items }; save('news.json', all); return r; } const old = load('news.json', {})[id]; return old && Array.isArray(old.items) ? { ...r, items: old.items, saved: old.at } : r;
});
