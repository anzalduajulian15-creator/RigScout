// Connecting the places you play. It looks at what is on this PC, gets a launcher when you ask for it, opens the right sign-in, and never sees a password.
// Every address and every program in here is fixed. Nothing that comes from the internet or the page can add one.
const { execFile, spawn } = require('child_process'), fs = require('fs'), path = require('path');
const APPS = {
  steam: { get: 'Valve.Steam', open: 'steam://open/main', site: 'https://store.steampowered.com/about/' }, xbox: { get: null, open: 'msxbox://', site: 'ms-windows-store://pdp/?ProductId=9MV0B5HZVK9Z' }, epic: { get: 'EpicGames.EpicGamesLauncher', open: 'com.epicgames.launcher://store', site: 'https://store.epicgames.com/download' },
  gog: { get: 'GOG.Galaxy', open: 'goggalaxy://', site: 'https://www.gog.com/galaxy' }, ea: { get: 'ElectronicArts.EADesktop', open: 'link2ea://launchgame/', site: 'https://www.ea.com/ea-app' }, ubisoft: { get: 'Ubisoft.Connect', open: 'uplay://', site: 'https://www.ubisoft.com/ubisoft-connect/download' },
  battlenet: { get: null, open: 'battlenet://', site: 'https://download.battle.net/' }, riot: { get: null, open: null, site: 'https://www.riotgames.com/' } };
const CLOUD = { xbox: 'https://www.xbox.com/play', geforce: 'https://play.geforcenow.com/', luna: 'https://luna.amazon.com/' };
const BROWSERS = new Set(['msedge.exe', 'chrome.exe', 'brave.exe', 'vivaldi.exe']);
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
module.exports = ({ lib, homes, open, run, get, load, save, send, DEMO, admin = () => false, plain = (s) => s, fine = () => true }) => {
  const games = require('./data/cloud'); let busy = null, naming = false;
  const win = () => { if (process.platform !== 'win32') throw new Error('Only available on Windows.'); };
  async function view(force) {
    const l = await lib.state(!!force), h = homes(), n = (s) => l.games.filter((g) => g.store === s).length, out = {};
    for (const s of Object.keys(APPS)) out[s] = { here: l.stores.includes(s), games: n(s), can: !!APPS[s].get, busy: busy === s };
    Object.assign(out.steam, { in: !!l.steam, who: l.steam || '' }); Object.assign(out.xbox, { in: !!l.xbox, who: l.xbox || '', sign: l.canSign });
    for (const k of ['playstation', 'nintendo']) out[k] = { who: h[k].who || '' }; return out;
  }
  // Gets a launcher through winget, Microsoft's own installer, which checks the file. Windows may ask for approval. Stores winget does not carry open their own download page.
  async function fetchApp(s) {
    if (!Object.hasOwn(APPS, s)) throw new Error('Unknown store'); const a = APPS[s]; if (busy) throw new Error('Something is still being installed.'); if (DEMO) return { text: 'This is a sample PC, so nothing was installed.' }; win();
    if (!a.get) { await open(a.site); return { text: 'Its official download page is open. Install it, then come back. This step ticks itself.' }; }
    busy = s; try { const c = await run(a.get); if (c !== 10) { await open(a.site); return { text: 'Windows could not install it by itself, so its official download page is open.' }; } return { text: 'Installed.' }; } finally { busy = null; }
  }
  async function start(s) { if (!Object.hasOwn(APPS, s)) throw new Error('Unknown store'); if (DEMO) return true; win(); await open(APPS[s].open || APPS[s].site); return true; }
  // Opens a page in the browser the person already uses and trusts, as a plain window without tabs. Their sign-ins, saved cards and protection all stay with that browser.
  const reg = (a) => new Promise((ok) => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe'), a, { windowsHide: true, timeout: 5000 }, (e, o) => ok(e ? '' : String(o))));
  async function browser() {
    const id = (/ProgId\s+REG_SZ\s+([\w.-]{2,80})/.exec(await reg(['query', 'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice', '/v', 'ProgId'])) || [])[1]; if (!id) return null;
    const exe = (/REG_(?:EXPAND_)?SZ\s+"([^"]+\.exe)"/i.exec(await reg(['query', `HKCR\\${id}\\shell\\open\\command`, '/ve'])) || [])[1]; return exe && BROWSERS.has(path.win32.basename(exe).toLowerCase()) && fs.existsSync(exe) ? exe : null;
  }
  async function pane(url) {
    if (new URL(url).protocol !== 'https:') throw new Error('Only safe pages open here.'); if (DEMO) return true; const exe = process.platform === 'win32' && !admin() ? await browser().catch(() => null) : null; if (!exe) { await open(url); return true; }
    return new Promise((ok) => { const p = spawn(exe, [`--app=${url}`], { detached: true, stdio: 'ignore' }); p.on('error', () => ok(open(url).then(() => true))); p.on('spawn', () => { p.unref(); ok(true); }); });
  }
  const cloudList = () => { const mine = new Set(lib.names().map(plain)); return games.map(([id, name, free]) => ({ id, name, free: !!free, mine: mine.has(plain(name)) })); };
  async function cloud(where, id) {
    where = String(where); if (!Object.hasOwn(CLOUD, where)) throw new Error('Unknown service'); if (!id) return pane(CLOUD[where]); const g = games.find((x) => x[0] === String(id)); if (!g || where !== 'xbox') throw new Error('That game is not on the list.'); return pane(`https://play.xbox.com/products/${g[0]}/${slug(g[1])}`);
  }
  // Steam games you have played before that are not on this PC now. Their names come from Steam's store, one at a time, and are kept.
  function away() { if (DEMO) return { list: [{ id: '620', name: 'Portal 2', mins: 840, last: 0 }, { id: '413150', name: 'Stardew Valley', mins: 5120, last: 0 }, { id: '105600', name: 'Terraria', mins: 2210, last: 0 }], more: false }; const names = load('names.json', {}), l = lib.away().slice(0, 60), list = l.filter((g) => names[g.id] && fine(g.id, names[g.id])).map((g) => ({ id: g.id, name: names[g.id], mins: g.mins, last: g.last })); if (!DEMO) learn(l.filter((g) => names[g.id] === undefined)); return { list, more: !DEMO && l.some((g) => names[g.id] === undefined) }; }
  async function learn(l) { if (naming || !l.length) return; naming = true; let bad = 0; try { for (const g of l) { try { const j = await get(`https://store.steampowered.com/api/appdetails?appids=${g.id}&filters=basic&l=en`), d = j && j[g.id]; const names = load('names.json', {}); names[g.id] = d && d.success && d.data && d.data.type === 'game' ? String(d.data.name).replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 90) : null; save('names.json', names); bad = 0; } catch { if (++bad > 2) break; } await new Promise((r) => setTimeout(r, 1600)); } } finally { naming = false; send('away-more'); } }
  // Steam starts its own install window, where the person picks the drive.
  async function install(id) { id = String(id); if (!/^[1-9]\d{0,9}$/.test(id) || !(DEMO || lib.away().some((g) => g.id === id))) throw new Error('That game is not in your Steam history.'); if (DEMO) return true; win(); await open(`steam://install/${id}`); return true; }
  return { view, fetchApp, start, pane, cloud, cloudList, away, install };
};
Object.assign(module.exports, { APPS, CLOUD, slug });
