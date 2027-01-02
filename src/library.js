// The game library: finds games, starts them, records each session, and keeps the gamer card.
const { shell, dialog, nativeImage, protocol, safeStorage } = require('electron');
const { spawn, execFile } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const L = require('./lib/library'), A = require('./lib/analyze'), { readCapped } = require('./lib/guard'), TL = require('./lib/tally'), HB = require('./lib/habits'), GS = require('./lib/gameset'), X = require('./lib/xbox'), FR = require('./lib/friends');
const SYS = process.env.SystemRoot || 'C:\\Windows';

module.exports = function makeLibrary(x) {
  const { app, prefs, savePrefs, load, save, send, get, net, PS, psArgs, DEMO } = x, demo = DEMO ? require('./lib/demo').library : null;
  const { pictureFrom } = require('./lib/guard'), artDir = path.join(app.getPath('userData'), 'art'), read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  let level = null, signing = null, games = null, stores = [], errors = [], found = 0, busy = null, me = null, times = {}, ach = {}, playing = null, watcher = null, watched = '';
  let plays = DEMO ? demo.plays : load('plays.json', []), xbox = DEMO ? demo.xbox : load('xbox.json', null);
  let tally = DEMO ? {} : load('tally.json', null);
  const keyOf = (g) => g.store + ':' + g.id, byKey = (k) => (games || []).find((g) => keyOf(g) === k), mine = () => prefs.mine || [];
  const steamRoot = () => (x.rig() && x.rig().steamPath ? path.normalize(x.rig().steamPath) : null);

  // ---- Finding games ----
  const others = () => new Promise((ok) => execFile(PS, psArgs('library.ps1'), { windowsHide: true, maxBuffer: 8e6, timeout: 90000 }, (e, out, err) => { try { const j = A.normalize(JSON.parse(out.trim())); ok({ games: [].concat(j.games || []), stores: [].concat(j.stores || []), errors: [].concat(j.errors || []) }); } catch { ok({ games: [], stores: [], errors: [(err || (e && e.message) || 'Windows did not answer').slice(0, 200)] }); } }));
  function readSteam() {
    const root = steamRoot(); if (!root) return;
    me = L.steamUser(read(path.join(root, 'config', 'loginusers.vdf'))); if (!me) return;
    const u = path.join(root, 'userdata', me.folder, 'config'); times = L.steamTimes(read(path.join(u, 'localconfig.vdf'))); ach = L.steamAchievements(read(path.join(u, 'librarycache', 'achievement_progress.json')));
  }
  // Steam's level is on the same public card people see when they hover over a name.
  async function steamLevel() { if (DEMO || !me || level) return; try { const j = await get(`https://steamcommunity.com/miniprofile/${me.folder}/json`); const n = +j.level; if (Number.isInteger(n) && n >= 0 && n < 1e5) { level = n; send('library-changed'); } } catch { /* a private profile simply shows no level */ } }
  function refresh(force) {
    if (busy) return busy; if (games && !force && Date.now() - found < 5 * 6e4) return Promise.resolve();
    busy = (async () => {
      if (DEMO) { games = demo.games; stores = demo.stores; me = demo.me; times = demo.times; ach = demo.ach; found = Date.now(); return; }
      readSteam(); const steam = x.steamLibrary(), rest = process.platform === 'win32' ? await others() : { games: [], stores: [], errors: [] }, seen = new Set();
      stores = [...(steamRoot() ? ['steam'] : []), ...rest.stores]; errors = rest.errors;
      games = [...steam.map((g) => ({ store: 'steam', id: g.appid, name: g.name, dir: g.dir })), ...rest.games, ...mine().map((g) => ({ ...g, store: 'other', dir: g.exe }))].filter((g) => L.STORES[g.store] && g.id && !seen.has(keyOf(g)) && seen.add(keyOf(g)));
      found = Date.now(); watch(); fillArt(); steamLevel();
    })().finally(() => { busy = null; });
    return busy;
  }
  // Games from other stores borrow their pictures and requirements from the same game on Steam.
  const gogArt = {};
  async function gogPics(g) { if (!/^\d{5,12}$/.test(g.id) || gogArt[g.id]) return; try { const j = await get(`https://api.gog.com/products/${g.id}`), fix = (u) => { u = String(u || '').replace(/^\/\//, 'https://'); return /^https:\/\/images(-\d)?\.gog-statics\.com\/[\w./-]+$/.test(u) ? u : null; }, i = j.images || {}; gogArt[g.id] = { bg: fix(i.background), cover: fix(i.logo2x) || fix(i.logo) }; } catch { gogArt[g.id] = {}; } }
  const steamId = (g) => (g.store === 'steam' ? String(g.id) : (prefs.twin || {})[L.plain(g.name)] || (x.builtIn(g.name) || {}).appid || null);
  let filling = false;
  async function fillArt() {
    if (filling || DEMO) return; filling = true; prefs.twin ||= {}; let misses = 0;
    for (const g of games.filter((y) => y.store !== 'steam')) {
      const k = L.plain(g.name); if (!k || k in prefs.twin) continue;
      try { const r = await get('https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=' + encodeURIComponent(g.name.slice(0, 60))), hit = L.bestMatch(g.name, (r.items || []).filter((i) => i.type === 'app')); prefs.twin[k] = hit ? String(hit.id) : null; savePrefs(); send('library-changed'); } catch { if (++misses > 2) break; }
      await new Promise((r) => setTimeout(r, 1500));
    }
    for (const g of games.filter((y) => y.store === 'gog')) { await gogPics(g); }
    filling = false; send('library-changed'); x.fillGames();
  }

  // ---- Pictures ----
  const artFile = (k) => path.join(artDir, crypto.createHash('sha256').update(k).digest('hex').slice(0, 32) + '.jpg');
  const NAMES = { hero: ['library_hero.jpg'], cover: ['library_600x900.jpg', 'library_capsule.jpg'] };
  function steamArt(id, kind) {
    const root = steamRoot(); if (!root || !/^\d{1,10}$/.test(id)) return null;
    const base = path.join(root, 'appcache', 'librarycache'), dir = path.join(base, id); let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { /* older Steam keeps them side by side */ }
    for (const n of NAMES[kind]) {
      for (const d of [dir, ...list.filter((y) => y.isDirectory()).slice(0, 40).map((y) => path.join(dir, y.name))]) { const f = path.join(d, n); if (fs.existsSync(f)) return f; }
      const f = path.join(base, `${id}_${n}`); if (fs.existsSync(f)) return f;
    }
    return null;
  }
  // One small copy of each picture is kept on the drive, so it is only made once. The folder never holds more than 800.
  const smallDir = path.join(app.getPath('userData'), 'small'); let swept = false, making = 0; const queue = [], tidy = require('./lib/tidy');
  async function small(from, width, stamp = 0) {
    const f = path.join(smallDir, crypto.createHash('sha256').update(`${width}|${stamp}|${from}`).digest('hex').slice(0, 32)), give = (n) => new Response(n, { headers: { 'Content-Type': n[0] === 0x89 ? 'image/png' : 'image/jpeg', 'Cache-Control': 'max-age=86400' } });
    try { const st = await fs.promises.stat(f); if (Date.now() - st.mtimeMs < 30 * 864e5) return give(await fs.promises.readFile(f)); } catch { /* not made yet */ }
    // Four at a time. Each one is large for the moment it is open.
    while (making >= 4) await new Promise((ok) => queue.push(ok)); making++; try {
    let n; if (/^https:/.test(from)) { const r = await net.fetch(from, { credentials: 'omit', signal: AbortSignal.timeout(15000) }); if (!r.ok || !pictureFrom(r.url || from) || +r.headers.get('content-length') > 8e6) return new Response(null, { status: 404 }); n = Buffer.from(await r.arrayBuffer()); } else n = await fs.promises.readFile(from);
    if (n.length > 8e6) return new Response(null, { status: 404 }); const i = nativeImage.createFromBuffer(n), z = i.getSize(); if (i.isEmpty() || z.width * z.height > 3e7) return new Response(null, { status: 404 });
    const s = z.width > width ? i.resize({ width, quality: 'good' }) : i, out = n[0] === 0x89 ? s.toPNG() : s.toJPEG(84);
    fs.promises.mkdir(smallDir, { recursive: true }).then(() => fs.promises.writeFile(f, out)).then(sweepSmall).catch(() => {}); return give(out);
    } finally { making--; const next = queue.shift(); if (next) next(); tidy.soon(); }
  }
  async function sweepSmall() { if (swept) return; swept = true; setTimeout(() => { swept = false; }, 6e5).unref?.(); const l = await fs.promises.readdir(smallDir); if (l.length <= 800) return; const t = []; for (const n of l) try { t.push([n, (await fs.promises.stat(path.join(smallDir, n))).mtimeMs]); } catch { /* gone already */ } for (const [n] of t.sort((a, b) => a[1] - b[1]).slice(0, l.length - 600)) await fs.promises.rm(path.join(smallDir, n), { force: true }); }
  // The window asks for a picture by game, never by file name, and only known games are answered.
  protocol.handle('rigart', async (req) => {
    const none = () => new Response(null, { status: 404 });
    try {
      const at9 = new URL(req.url), [, kind, raw] = at9.pathname.split('/'), wide = at9.searchParams.get('w') === '240' ? 240 : 360, k = decodeURIComponent(raw || ''); let f = null;
      if (kind === 'me' || kind === 'xbox') f = artFile(kind); else if (kind === 'look') { if (!['head', 'page', 'card'].includes(k)) return none(); f = artFile('look:' + k); } else if (kind === 'steam' && me && steamRoot()) f = path.join(steamRoot(), 'config', 'avatarcache', me.id + '.png');
      // A still from YouTube for a shared video, fetched here so the window itself never contacts YouTube.
      else if (kind === 'vid') { if (!/^[\w-]{11}$/.test(k) || DEMO) return none(); const r = await net.fetch(`https://i.ytimg.com/vi/${k}/mqdefault.jpg`, { credentials: 'omit', signal: AbortSignal.timeout(8000) }), n = Buffer.from(await r.arrayBuffer()); return r.ok && n.length < 2e5 && n[0] === 0xff && n[1] === 0xd8 ? new Response(n, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=86400' } }) : none(); }
      // Pictures from the stores, made small here. The window keeps every picture it has shown, so small ones keep a long evening of browsing light.
      else if (kind === 'mod') { if (!/^[\w.-]{3,260}\.png$/.test(k) || DEMO) return none(); return await small(require('./lib/thunder').shelf() + k, 104); }
      else if (kind === 'small') return DEMO || !pictureFrom(k) ? none() : await small(k, wide);
      else { const g = byKey(k); if (!g) return none(); f = kind === 'bg' ? artFile(k) : NAMES[kind] && steamId(g) ? steamArt(steamId(g), kind) : null; }
      // Last resort: the picture that came with the game itself.
      if (kind === 'icon') { const g = byKey(k), at = g && (g.store === 'xbox' ? g.exe : /\.exe$/i.test(g.exe || '') ? path.isAbsolute(g.exe) ? g.exe : path.join(g.dir || '', g.exe) : null); if (!at || !fs.existsSync(at)) return none(); const i = /\.(png|jpe?g)$/i.test(at) ? nativeImage.createFromPath(at) : await nativeImage.createThumbnailFromPath(at, { width: 256, height: 256 }); return i.isEmpty() ? none() : new Response(i.toPNG(), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=3600' } }); }
      if (!f) return none(); const st = await fs.promises.stat(f); if (!st.isFile() || st.size > 12e6) return none();
      if (kind === 'cover') return await small(f, wide, st.mtimeMs);
      return new Response(await fs.promises.readFile(f), { headers: { 'Content-Type': /\.png$/.test(f) ? 'image/png' : 'image/jpeg', 'Cache-Control': 'max-age=3600' } });
    } catch { return none(); }
  });
  async function pick(k, width) {
    const r = await dialog.showOpenDialog(x.win(), { title: 'Choose a picture', properties: ['openFile'], filters: [{ name: 'Pictures', extensions: ['jpg', 'jpeg', 'png'] }] });
    if (r.canceled || !r.filePaths[0]) return false;
    let img = nativeImage.createFromPath(r.filePaths[0]); if (img.isEmpty()) throw new Error('That picture could not be opened. Try a JPG or PNG.');
    // Saved as a fresh copy, which also drops the place and camera details phones hide in photos.
    if (img.getSize().width > width) img = img.resize({ width, quality: 'best' });
    fs.mkdirSync(artDir, { recursive: true }); fs.writeFileSync(artFile(k), img.toJPEG(86)); return true;
  }

  // ---- Playing ----
  async function play(k) {
    const g = byKey(k); if (!g) throw new Error('That game is no longer installed.'); const l = L.launch(g); if (DEMO) return { name: g.name };
    if (!l) throw new Error(`${L.STORES[g.store]} did not share how to start this game. Open it from there once, then try again.`);
    if (process.platform !== 'win32') throw new Error('Only available on Windows.'); await x.beforePlay(g);
    const admin = !!(x.rig() && x.rig().admin), explorer = (a) => new Promise((ok, no) => { const p = spawn(path.join(SYS, 'explorer.exe'), [a], { detached: true, stdio: 'ignore' }); p.on('error', no); p.on('spawn', () => { p.unref(); ok(); }); });
    // Going through Explorer means a game never inherits administrator rights from RigWingman.
    if (l.app) await explorer('shell:AppsFolder\\' + l.app);
    else if (l.url) await (admin ? explorer(l.url) : shell.openExternal(l.url));
    else {
      if (!fs.existsSync(l.exe)) throw new Error('The game\u2019s file has moved. Remove it and add it again.');
      if (l.args.length) { if (admin) throw new Error('RigWingman is running as administrator. Close it, open it normally, then press Play.'); spawn(l.exe, l.args, { cwd: path.dirname(l.exe), detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); }
      else if (admin) await explorer(l.exe); else { const e = await shell.openPath(l.exe); if (e) throw new Error(e); }
    }
    return { name: g.name };
  }
  function begin(g) { x.onGame(true, g); playing = { g, at: Date.now(), seen: [] }; if (x.settings().overlayPlay && !x.overlayOn()) { playing.overlay = true; x.toggleOverlay(); } send('playing', { key: keyOf(g), name: g.name, at: playing.at }); }
  // Totals start from the sessions already saved, then grow with each new one.
  function counted() { if (!tally) { tally = TL.from(plays.slice(1), (k) => (byKey(k) || {}).name); } return tally; }
  function end() {
    if (!playing) return; const p = playing, seenFps = x.frames.stop(); playing = null; x.onGame(false); if (p.overlay && x.overlayOn()) x.toggleOverlay(); send('playing', null);
    if (Date.now() - p.at < 6e4) return;
    plays = [L.sessionRow(keyOf(p.g), p.at, Date.now(), p.seen.length, A.judgeSession(p.seen, seenFps)), ...plays].slice(0, 1000); save('plays.json', plays); if (!DEMO) { counted(); TL.add(tally, keyOf(p.g), p.g.name, p.at, plays[0].mins); save('tally.json', tally); } if (!DEMO) readSteam(); send('library-changed');
  }
  function watch() {
    const list = x.settings().trackPlay && process.platform === 'win32' && !DEMO ? games.filter((g) => g.dir).map((g) => ({ g, dir: g.dir })) : [], sig = JSON.stringify(list.map((y) => y.dir)); if (sig === watched) return;
    if (watcher) { const w = watcher; watcher = null; w.kill(); end(); } watched = sig; if (!list.length) return;
    const f = path.join(app.getPath('userData'), 'watch.json'); fs.writeFileSync(f, JSON.stringify(list.map((y, n) => ({ n, dir: y.dir }))));
    const p = watcher = spawn(PS, psArgs('play.ps1', '-ParentPid', String(process.pid), '-List', f), { windowsHide: true }); let buf = ''; p.stdout.setEncoding('utf8'); p.on('error', () => {});
    p.stdout.on('data', (d) => { if (watcher !== p) return; buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = /^(game|pid) (-?\d+)(?: (\d+))?/.exec(buf.slice(0, i)); buf = buf.slice(i + 1); if (!m) continue; if (m[1] === 'pid') { if (playing) x.frames.start(+m[2]); continue; } end(); const hit = list[+m[2]]; if (hit) { begin(hit.g); x.frames.start(+m[3]); } } });
    p.on('close', () => { if (watcher === p) { watcher = null; watched = ''; end(); } });
  }

  // ---- Gamer card ----
  const xkey = () => { try { return prefs.xboxKey ? safeStorage.decryptString(Buffer.from(prefs.xboxKey, 'base64')) : null; } catch { return null; } };
  // ---- Xbox sign-in ----
  const ask = async (u, o = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await net.fetch(u, { ...o, signal: c.signal, credentials: 'omit' }), text = await readCapped(r, 8e6); let json = null; try { json = JSON.parse(text); } catch { /* an empty reply */ } return { status: r.status, json }; } finally { clearTimeout(t); } };
  const keep = (v) => { if (v) prefs.xboxPass = safeStorage.encryptString(v).toString('base64'); else delete prefs.xboxPass; savePrefs(); }, pass = () => { try { return prefs.xboxPass ? safeStorage.decryptString(Buffer.from(prefs.xboxPass, 'base64')) : null; } catch { return null; } };
  async function fromMicrosoft(access) {
    const r = await X.profile(ask, access), account = L.xboxAccount(r.profile); if (!account) throw new Error('Xbox answered without a profile. Try again.');
    xbox = { at: Date.now(), ...account, titles: L.xboxTitles(r.titles), pic: false }; const url = L.xboxArt(L.setting(r.profile, 'gamedisplaypicraw'));
    try { const u = new URL(url); if (u.protocol === 'https:' && /(^|\.)xboxlive\.com$/.test(u.hostname)) { const b = Buffer.from(await (await net.fetch(u.href, { credentials: 'omit' })).arrayBuffer()), i = b.length < 5e6 ? nativeImage.createFromBuffer(b) : null; if (i && !i.isEmpty()) { fs.mkdirSync(artDir, { recursive: true }); fs.writeFileSync(artFile('xbox'), i.resize({ width: 256, quality: 'best' }).toJPEG(88)); xbox.pic = Date.now(); } } } catch { /* the card works without a picture */ }
    save('xbox.json', xbox); send('library-changed');
  }
  async function signIn() {
    const id = await x.xboxId(); if (!id) throw new Error('Xbox sign-in is not switched on in this version yet.'); if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows could not protect your sign-in, so RigWingman did not start it.');
    if (signing) signing.off = true; const me2 = signing = { off: false }, s = await X.begin(ask, id);
    (async () => { try { const t = await X.wait(ask, id, s, () => me2.off); send('xbox', { state: 'reading' }); await fromMicrosoft(t.access); keep(t.refresh); send('xbox', { state: 'done', name: xbox.name }); } catch (e) { if (!me2.off) send('xbox', { state: 'failed', text: e.message }); } finally { if (signing === me2) signing = null; } })();
    return { code: s.code };
  }
  async function refreshXbox() { const p = pass(); if (p) { const id = await x.xboxId(); if (!id) return; try { const t = await X.renew(ask, id, p); keep(t.refresh); await fromMicrosoft(t.access); } catch (e) { if (e.ended) keep(null); } } else { const k = xkey(); if (k) await readXbox(k); } }
  // Friends need a fresh Xbox pass now and then. One lasts long enough to reuse for most of an hour.
  let entry = null;
  async function xboxFriends() {
    if (pass()) { if (!entry || Date.now() - entry.at > 45 * 6e4) { const id = await x.xboxId(); if (!id) return null; const t = await X.renew(ask, id, pass()).catch((e) => { if (e.ended) keep(null); throw e; }); keep(t.refresh); entry = { at: Date.now(), ...(await X.enter(ask, t.access)) }; } try { return await X.friends(ask, entry.h); } catch (e) { if (e.stale) entry = null; throw e; } }
    const k = xkey(); if (!k) return null; const r = await ask('https://xbl.io/api/v2/friends', { headers: { 'X-Authorization': k, Accept: 'application/json' } }); if (r.status !== 200) throw new Error('xbl.io did not share your friends list right now.'); return r.json;
  }
  function friendBase() { const root = steamRoot(); if (root && !me) readSteam(); return { steam: root && me ? FR.steamFriends(read(path.join(root, 'userdata', me.folder, 'config', 'localconfig.vdf')), me.folder) : [], steamReady: !!(root && me), xboxReady: !!(prefs.xboxPass || prefs.xboxKey) }; }
  async function readXbox(key) {
    const askOne = async (u) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await net.fetch('https://xbl.io/api/v2/' + u, { signal: c.signal, headers: { 'X-Authorization': key, Accept: 'application/json' } }); if (r.status === 401 || r.status === 403) throw new Error('xbl.io did not accept that key. Copy it again from your xbl.io page.'); if (!r.ok) throw new Error(r.status === 429 ? 'xbl.io says you asked too often. Try again in an hour.' : 'xbl.io is not answering right now.'); return JSON.parse(await readCapped(r, 8e6)); } finally { clearTimeout(t); } };
    const account = L.xboxAccount(await askOne('account')); if (!account) throw new Error('xbl.io answered without an Xbox account. Check that you signed in there.');
    let titles = []; try { titles = L.xboxTitles(await askOne('achievements')); } catch { /* the score alone is still useful */ }
    xbox = { at: Date.now(), ...account, titles }; save('xbox.json', xbox); send('library-changed');
  }
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
  const hours = (m) => Math.round(m / 6) / 10, played = (k) => plays.filter((p) => p.id === k);
  function row(g, res) {
    const k = keyOf(g), sid = steamId(g), ses = played(k), t = g.store === 'steam' && times[g.id], xt = g.store === 'xbox' && xbox && xbox.titles.find((y) => L.sameGame(y.name, g.name));
    const own = ses.reduce((n, p) => n + p.mins, 0), mins = t ? t.mins : own, custom = DEMO ? g.bg : fs.existsSync(artFile(k)) ? `rigart://a/bg/${encodeURIComponent(k)}?${(prefs.bgv || {})[k] || 0}` : null;
    const steam = (n) => (sid ? [`rigart://a/${n === 'library_hero.jpg' ? 'hero' : 'cover'}/${encodeURIComponent(k)}`, `https://cdn.cloudflare.steamstatic.com/steam/apps/${sid}/${n}`] : []), base = x.gameRow({ ...(x.builtIn(g.name, sid) || {}), name: g.name, appid: sid }, res, true);
    const header = base.image ? [base.image] : [];
    // A settled session is the best guide, so skip very short ones.
    const real = ses.find((p) => p.fps && p.mins >= 3); Object.assign(base, x.tuned({ ...base, name: g.name }, res, real && { fps: real.fps, limit: real.limit }));
    return { ...base, name: L.realName(g.name), key: k, store: g.store, steam: sid, mins, last: Math.max((t && t.last) || 0, ses[0] ? ses[0].at : 0, (xt && xt.last) || 0), ach: g.store === 'steam' ? ach[g.id] || null : null, gs: xt ? { got: xt.score, of: xt.max } : null, sessions: ses.slice(0, 20), custom: !!custom, bg: [...(custom ? [custom] : []), ...(DEMO ? [] : [...steam('library_hero.jpg'), ...header, ...(g.store === 'gog' ? [(gogArt[g.id] || {}).bg].filter(Boolean) : [])])], icon: !DEMO && g.exe && g.store !== 'riot' ? `rigart://a/icon/${encodeURIComponent(k)}` : null, cover: DEMO ? [] : [...steam('library_600x900.jpg'), ...header, ...[(gogArt[g.id] || {}).cover].filter(Boolean)], ready: !!L.launch(g), mine: g.store === 'other' };
  }
  function card() {
    const p = prefs.profile || (DEMO ? demo.profile : {}), sum = (o, f) => Object.values(o).reduce((n, v) => n + f(v), 0), tiles = [];
    if (me) tiles.push({ store: 'steam', level: DEMO ? demo.level : level, pic: DEMO ? null : 'rigart://a/steam/me', who: me.name, ...steamScore(sum(ach, (v) => v.got), Math.round(sum(times, (v) => v.mins) / 60)) });
    if (xbox) tiles.push({ store: 'xbox', pic: xbox.pic ? `rigart://a/xbox/me?${xbox.pic}` : null, who: xbox.name, value: xbox.score, what: 'Gamerscore', more: `${xbox.titles.length.toLocaleString('en-US')} games played` });
    for (const [i, s] of (p.scores || []).entries()) tiles.push({ ...s, typed: i });
    // Every other launcher on this PC gets a card too, with what RigWingman can count by itself.
    const have = new Set(tiles.map((t) => String(t.store).toLowerCase()));
    for (const s of stores) { if (s === 'other' || have.has(s) || have.has(L.STORES[s].toLowerCase())) continue; const own = (games || []).filter((g) => g.store === s), mins = own.reduce((n, g) => n + played(keyOf(g)).reduce((a, y) => a + y.mins, 0), 0); tiles.push({ store: s, auto: true, who: '', value: own.length, what: own.length === 1 ? 'game installed' : 'games installed', more: mins ? `${Math.round(mins / 6) / 10} hours tracked` : '' }); }
    return { name: p.name || (me && me.name) || 'Player 1', motto: p.motto || '', colour: p.colour || 'gpu', pic: DEMO ? demo.pic : p.pic ? `rigart://a/me/me?${p.picv || 0}` : me ? 'rigart://a/steam/me' : null, hasPic: !!p.pic, tiles, signed: !!prefs.xboxPass, xboxKey: !!prefs.xboxKey || (DEMO && !!xbox) };
  }
  // Steam writes achievements to this PC only after a game's page was opened there. Until then the hours say more than a zero.
  const steamScore = (got, hrs) => (got || !hrs ? { value: got, what: 'achievements', more: `${hrs.toLocaleString('en-US')} hours played` } : { value: hrs, what: 'hours played', more: 'Open a game\u2019s page in Steam once to count its achievements' });
  const COLOURS = ['gpu', 'cpu', 'ram', 'disk', 'board', 'cool', 'sun', 'good'], profile = () => (prefs.profile ||= DEMO ? structuredClone(demo.profile) : {});
  const api = {
    // What the connection steps need to know: which launchers are here and who is signed in.
    async state(force) { await refresh(force && Date.now() - found > 7000); if (force && !DEMO) { try { readSteam(); } catch { /* Steam is writing the file */ } } return { stores, games: games.map((g) => ({ store: g.store })), steam: me ? me.name || 'you' : '', steamId: me ? String(me.id || '') : '', xbox: xbox ? xbox.name || 'you' : '', canSign: DEMO || !!(await x.xboxId().catch(() => null)) }; },
    names: () => (games || []).map((g) => g.name),
    away() { const here = new Set((games || []).filter((g) => g.store === 'steam').map((g) => String(g.id))); return Object.entries(times).filter(([id, t]) => !here.has(id) && t.mins >= 10).map(([id, t]) => ({ id, mins: t.mins, last: t.last })).sort((a, b) => b.last - a.last); },
    async list(res, force) { await refresh(!!force); if (!DEMO && (prefs.xboxKey || prefs.xboxPass) && xbox && Date.now() - xbox.at > 6 * 36e5) { xbox.at = Date.now(); refreshXbox().catch(() => {}); }
      const rows = games.map((g) => row(g, res)), have = new Set(rows.map((r) => L.plain(r.name)));
      const console_ = xbox ? xbox.titles.filter((t) => !have.has(L.plain(t.name))).sort((a, b) => b.last - a.last).slice(0, 60) : [];
      return { games: rows, stores: Object.keys(L.STORES).filter((s) => stores.includes(s) || rows.some((r) => r.store === s) || (s === 'xbox' && xbox)), names: L.STORES, elsewhere: console_, card: card(), playing: playing && { key: keyOf(playing.g), name: playing.g.name, at: playing.at }, errors, track: x.settings().trackPlay, canSign: DEMO || !!(await x.xboxId().catch(() => null)) }; },
    // Which game a crashed program belongs to, by its folder.
    nameOf(p) { const f = String(p || '').toLowerCase().replace(/\//g, '\\'); if (!f) return null; const g = (games || []).find((y) => { const d = String(y.dir || y.exe || '').toLowerCase().replace(/\//g, '\\').replace(/\\+$/, ''); return d.length > 6 && (f === d || f.startsWith(d + '\\')); }); return g ? g.name : null; },
    play, end, twins: () => (games || []).map(steamId).filter(Boolean), watch: () => { if (games) watch(); },
    live(v) { if (playing && playing.seen.length < 20000) playing.seen.push({ cpuTemp: v.cpuTemp, gpuTemp: v.gpuTemp, cpuLoad: v.cpuLoad, gpuLoad: v.gpuLoad, cpuMaxCore: v.cpuMaxCore, ramLoad: v.ramLoad, vramLoad: v.vramLoad }); },
    async background(k, clear) { if (!byKey(k)) throw new Error('That game is no longer installed.'); if (clear) { fs.rmSync(artFile(k), { force: true }); return true; } if (!(await pick(k, 1920))) return false; (prefs.bgv ||= {})[k] = Date.now(); savePrefs(); return true; },
    async add() {
      const r = await dialog.showOpenDialog(x.win(), { title: 'Choose the game\u2019s program', properties: ['openFile'], filters: [{ name: 'Games', extensions: ['exe'] }] }); if (r.canceled || !r.filePaths[0]) return null;
      const f = r.filePaths[0]; if (!L.launch({ store: 'other', exe: f })) throw new Error('Pick a game file on this PC that ends in .exe.');
      const g = { id: crypto.randomBytes(6).toString('hex'), name: clean(path.basename(f, path.extname(f)).replace(/[-_]+/g, ' '), 80), exe: f }; prefs.mine = [...mine().filter((y) => y.exe !== f), g].slice(-200); savePrefs(); await refresh(true); return 'other:' + g.id;
    },
    async rename(k, name) { const g = mine().find((y) => 'other:' + y.id === k); name = clean(name, 80); if (!g || !name) throw new Error('Give the game a name.'); g.name = name; savePrefs(); await refresh(true); },
    async drop(k) { prefs.mine = mine().filter((y) => 'other:' + y.id !== k); savePrefs(); fs.rmSync(artFile(k), { force: true }); await refresh(true); },
    profile(p) { const o = profile(); o.name = clean(p.name, 24); o.motto = clean(p.motto, 60); if (COLOURS.includes(p.colour)) o.colour = p.colour; savePrefs(); },
    pickArt: (k, w) => pick(k, w), dropArt: (k) => fs.rmSync(artFile(k), { force: true }),
    async picture(clear) { const o = profile(); if (clear) { fs.rmSync(artFile('me'), { force: true }); o.pic = false; } else { if (!(await pick('me', 256))) return false; o.pic = true; o.picv = Date.now(); } savePrefs(); return true; },
    score(s) { const o = profile(), store = clean(s.store, 24), who = clean(s.who, 40), value = Math.max(0, Math.min(1e9, Math.round(+s.value || 0))); if (!store || !who) throw new Error('Fill in the platform and your name there.'); o.scores = [...(o.scores || []).filter((y) => y.store !== store || y.who !== who), { store, who, value, what: clean(s.what, 24) || 'points' }].slice(-8); savePrefs(); },
    dropScore(i) { const o = profile(); o.scores = (o.scores || []).filter((_, n) => n !== +i); savePrefs(); },
    async xbox(key) {
      if (!key) { keep(null); entry = null; fs.rmSync(artFile('xbox'), { force: true }); delete prefs.xboxKey; xbox = null; save('xbox.json', null); savePrefs(); return; }
      key = String(key).trim(); if (!/^[\w-]{16,80}$/.test(key)) throw new Error('That does not look like an xbl.io key.'); if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows could not encrypt the key, so it was not saved.');
      await readXbox(key); prefs.xboxKey = safeStorage.encryptString(key).toString('base64'); savePrefs();
    },
    xboxFriends, friendBase, signIn, signCancel() { if (signing) signing.off = true; signing = null; },
    recapData(res, whole) {
      const RC = require('./lib/recap'), year = whole ? RC.yearOf() : null, r = RC.recap(plays, (k) => (byKey(k) || {}).name || ((tally || {})[k] || {}).name, Date.now(), year); if (!r && year) throw new Error(`RigWingman saw no game of yours in ${year} yet. It counts from the day you installed it.`); if (!r) throw new Error('Play a game with RigWingman open for a minute or more, then come back. Your month is made from your saved sessions.');
      const span = (m) => (m < 60 ? `${m} min` : `${Math.round(m / 6) / 10} h`), top = r.games.slice(0, 4), big = r.mins >= 60; const best = year && (() => { const m = Array(12).fill(0); for (const p of plays) if (p && p.mins > 0 && new Date(p.at).getFullYear() === year) m[new Date(p.at).getMonth()] += p.mins; const i = m.indexOf(Math.max(...m)); return new Date(year, i, 1).toLocaleDateString('en-US', { month: 'long' }); })(); return { year, name: card().name, hours: big ? Math.round(r.mins / 60) : r.mins, unit: big ? (Math.round(r.mins / 60) === 1 ? 'hour of gaming' : 'hours of gaming') : 'minutes of gaming', type: r.type, games: top.map((g) => { const f = byKey(g.id); return { name: g.name, share: g.mins / top[0].mins, time: span(g.mins), cover: f ? row(f, res).cover : [] }; }), facts: [[span(r.longest), 'longest session'], [String(r.days), r.days === 1 ? 'day played' : 'days played'], year ? [best, 'biggest month'] : r.fps ? [`${r.fps.value} fps`, r.fps.name] : [String(r.count), r.count === 1 ? 'session' : 'sessions']] };
    },
    forget() { plays = []; save('plays.json', plays); tally = {}; save('tally.json', tally); },
    cardData(res) { const c = card(), rows = (games || []).map((g) => row(g, res)).sort((a, b) => b.mins - a.mins); return { ...c, top: rows.slice(0, 4).filter((r) => r.mins).map((r) => ({ name: r.name, hours: hours(r.mins), cover: r.cover, store: L.STORES[r.store] })), bg: rows[0] ? rows[0].bg : [], games: rows.length }; },
    // Folders of games whose files an ordinary program may change. Games from the Xbox app are sealed by Windows.
    folders: async () => { await api.list('1080p').catch(() => {}); return (games || []).filter((g) => g.dir && g.store !== 'xbox' && !/\.exe$/i.test(g.dir) && fs.existsSync(g.dir)).map((g) => ({ name: g.name, store: g.store, dir: path.resolve(g.dir) })); },
    // For the person's own profile page: names, hours and the last day played. Nothing else leaves this list.
    brief: async () => { await refresh(false); return (games || []).map((g) => { const r = row(g, '1080p'); return { name: r.name, store: g.store, mins: r.mins, last: r.last }; }); },
    now: () => (playing ? { name: playing.g.name, store: playing.g.store, at: playing.at } : null),
    // Everything the achievements need to know, counted from what is on this PC.
    facts() {
      if (!tally) tally = DEMO ? demo.tally || {} : TL.from(plays, (k) => (byKey(k) || {}).name); const total = tally['*'] || {}, sets = new Map(), put = (key, o) => { if (!key) return; const y = sets.get(key) || { key, name: '', hours: 0, days: 0, longest: 0 }; for (const [k, v] of Object.entries(o)) if (v != null && v !== '') y[k] = typeof v === 'number' ? Math.max(y[k] || 0, v) : v; sets.set(key, y); };
      const nameSteam = (id) => ((games || []).find((g) => g.store === 'steam' && g.id === id) || {}).name || (tally['steam:' + id] || {}).name || '';
      for (const [id, t] of Object.entries(times)) if (t.mins > 0) put('s' + id, { appid: id, name: nameSteam(id), hours: t.mins / 60 });
      for (const [id, a] of Object.entries(ach)) if (a.of > 0) put('s' + id, { appid: id, name: nameSteam(id), pct: Math.floor(a.got / a.of * 100) });
      for (const t of xbox ? xbox.titles : []) put(GS.keyOf({ name: t.name }), { name: t.name, ...(t.max > 0 ? { pct: Math.floor(t.score / t.max * 100) } : {}) });
      for (const g of games || []) put(g.store === 'steam' ? 's' + g.id : GS.keyOf({ name: g.name }), { name: g.name, ...(g.store === 'steam' ? { appid: g.id } : {}) });
      for (const [k, t] of Object.entries(tally)) if (k !== '*') put(k.startsWith('steam:') ? 's' + k.slice(6) : GS.keyOf({ name: t.name }), { name: t.name, days: t.days, longest: t.longest / 60, hours: t.mins / 60 });
      for (const [k, h] of Object.entries(HB.habits(plays))) { if (!DEMO && tally[k]) tally[k].best = HB.keep(tally[k].best, h); put(k.startsWith('steam:') ? 's' + k.slice(6) : GS.keyOf({ name: (byKey(k) || {}).name || (tally[k] || {}).name }), h); }
      for (const [k, t] of Object.entries(tally)) if (k !== '*' && t.best) put(k.startsWith('steam:') ? 's' + k.slice(6) : GS.keyOf({ name: t.name }), { ...t.best, plays: Math.max(t.plays || 0, t.best.plays || 0) });
      const val = Object.values, by = (f) => { const m = new Map(); for (const p of plays) { const d = new Date(p.at).toDateString(); if (!m.has(d)) m.set(d, new Set()); m.get(d).add(f(p)); } return [...m.values()].reduce((n, s) => Math.max(n, s.size), 0); }, mins = (s) => Math.floor(Object.entries(tally).filter(([k]) => k.startsWith(s + ':')).reduce((n, [, t]) => n + t.mins, 0) / 60), endHour = (p) => new Date(p.at + p.mins * 6e4).getHours(), T = xbox ? xbox.titles : [];
      return { games: [...sets.values()].filter((g) => GS.KEY.test(g.key)), steamId: me && !DEMO ? me.id : null, steamGames: Object.entries(ach).map(([id, a]) => ({ id, got: a.got, of: a.of })), stats: { steamAch: val(ach).reduce((n, a) => n + a.got, 0), steamHours: Math.floor(val(times).reduce((n, t) => n + t.mins, 0) / 60), steamPlayed: val(times).filter((t) => t.mins > 0).length, steamPerfect: val(ach).filter((a) => a.of > 1 && a.got === a.of).length, steamLevel: level || 0, gamerscore: xbox ? xbox.score : 0, xboxPlayed: T.length, xboxFull: T.filter((t) => t.max > 0 && t.score >= t.max).length, ...Object.fromEntries(Object.keys(L.STORES).map((s) => ['h_' + s, mins(s)])), sessions: Math.max(plays.length, total.plays || 0), stores: new Set((games || []).map((g) => g.store)).size, installed: (games || []).length, days: Math.max(total.days || 0, new Set(plays.map((p) => new Date(p.at).toDateString())).size), longest: plays.reduce((n, p) => Math.max(n, p.mins), total.longest || 0), night: plays.filter((p) => endHour(p) >= 2 && endHour(p) < 5).length, early: plays.filter((p) => { const h = new Date(p.at).getHours(); return h >= 5 && h < 8; }).length, coolRun: plays.filter((p) => p.mins >= 60 && p.gpuTemp != null && p.gpuTemp < 65).length, fullTilt: plays.filter((p) => p.mins >= 60 && p.gpuLoad >= 95).length, dayGames: by((p) => p.id), dayStores: by((p) => p.id.split(':')[0]), backgrounds: Object.keys(prefs.bgv || {}).length } };
    },
    plays: () => plays, topSteam: () => Object.entries(times).sort((a, b) => b[1].last - a[1].last).map(([id]) => ({ id, name: ((games || []).find((g) => g.store === 'steam' && g.id === id) || {}).name })).filter((g) => g.name).slice(0, 4),
    stop() { end(); if (watcher) watcher.kill(); },
  };
  return api;
};
