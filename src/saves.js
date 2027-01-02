// Keeps copies of your game saves, in a folder you choose. Pick a folder that OneDrive, Google Drive or Dropbox copies, and they follow you to your next PC.
// Only known save folders are read. A restore always keeps a copy of what was there before it.
const fs = require('fs'), path = require('path'), fsp = fs.promises;
const LIST = `Minecraft Java|roaming|.minecraft/saves|minecraft
Elden Ring|roaming|EldenRing|elden ring
Stardew Valley|roaming|StardewValley/Saves|stardew
Terraria|docs|My Games/Terraria|terraria
Cyberpunk 2077|home|Saved Games/CD Projekt Red/Cyberpunk 2077|cyberpunk
Baldur's Gate 3|local|Larian Studios/Baldur's Gate 3/PlayerProfiles|baldur
Hogwarts Legacy|local|Hogwarts Legacy/Saved/SaveGames|hogwarts
Palworld|local|Pal/Saved/SaveGames|palworld
Valheim|low|IronGate/Valheim|valheim
Hades|docs|Saved Games/Hades|hades
Hades II|home|Saved Games/Hades II|hades ii
Hollow Knight|low|Team Cherry/Hollow Knight|hollow knight
Silksong|low|Team Cherry/Hollow Knight Silksong|silksong
Satisfactory|local|FactoryGame/Saved/SaveGames|satisfactory
The Witcher 3|docs|The Witcher 3/gamesaves|witcher 3
Red Dead Redemption 2|docs|Rockstar Games/Red Dead Redemption 2/Profiles|red dead redemption 2
Grand Theft Auto V|docs|Rockstar Games/GTA V/Profiles|grand theft auto v
Skyrim Special Edition|docs|My Games/Skyrim Special Edition/Saves|skyrim
Fallout 4|docs|My Games/Fallout4/Saves|fallout 4
Starfield|docs|My Games/Starfield/Saves|starfield
Factorio|roaming|Factorio/saves|factorio
RimWorld|low|Ludeon Studios/RimWorld by Ludeon Studios/Saves|rimworld
Lethal Company|low|ZeekerssRBLX/Lethal Company|lethal company
Schedule I|low|TVGS/Schedule I/Saves|schedule i
Phasmophobia|low|Kinetic Games/Phasmophobia|phasmophobia
The Sims 4|docs|Electronic Arts/The Sims 4/saves|sims 4
Cities: Skylines|local|Colossal Order/Cities_Skylines/Saves|cities: skylines
Cities: Skylines II|low|Colossal Order/Cities Skylines II/Saves|cities: skylines ii
Kerbal Space Program 2|low|Intercept Games/Kerbal Space Program 2/Saves|kerbal
Civilization VI|docs|My Games/Sid Meier's Civilization VI/Saves|civilization vi
Euro Truck Simulator 2|docs|Euro Truck Simulator 2/profiles|euro truck
American Truck Simulator|docs|American Truck Simulator/profiles|american truck
Dark Souls III|roaming|DarkSoulsIII|dark souls iii
Sekiro|roaming|Sekiro|sekiro
Monster Hunter Rise|home|Saved Games/CAPCOM/MONSTER HUNTER RISE|monster hunter rise
Balatro|roaming|Balatro|balatro
Undertale|local|UNDERTALE|undertale
Deltarune|local|DELTARUNE|deltarune
Cult of the Lamb|low|Massive Monster/Cult Of The Lamb/saves|cult of the lamb
Dave the Diver|low|nexon/DAVE THE DIVER/SteamSData|dave the diver
Vampire Survivors|roaming|Vampire_Survivors_Data|vampire survivors
Slime Rancher 2|low|MonomiPark/SlimeRancher2|slime rancher 2
Raft|low|Redbeet Interactive/Raft|raft
Subnautica|low|Unknown Worlds/Subnautica|subnautica
Green Hell|low|Creepy Jar/Green Hell|green hell
Risk of Rain 2|low|Hopoo Games, LLC/Risk of Rain 2|risk of rain 2
Ori and the Will of the Wisps|local|Ori and the Will of The Wisps|ori and
Kingdom Come: Deliverance II|home|Saved Games/kingdomcome2/saves|kingdom come`.split('\n').map((l) => { const [name, root, rel, like] = l.split('|'); return { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name, root, rel, like }; });
// These keep your progress with your account on their own servers, so there is nothing on the PC to copy.
const ONLINE = ['fortnite', 'valorant', 'apex legends', 'warzone', 'call of duty', 'league of legends', 'teamfight tactics', 'counter-strike', 'dota 2', 'overwatch', 'rocket league', 'roblox', 'genshin impact', 'honkai', 'zenless zone zero', 'wuthering waves', 'rainbow six', 'pubg', 'destiny 2', 'world of warcraft', 'final fantasy xiv', 'hearthstone', 'marvel rivals', 'fall guys', 'rust', 'escape from tarkov', 'the finals', 'helldivers', 'lost ark', 'path of exile', 'diablo iv', 'sea of thieves', 'dead by daylight', 'warframe', 'war thunder', 'world of tanks', 'guild wars 2', 'elder scrolls online', 'new world', 'throne and liberty', 'deadlock', 'arc raiders', 'battlefield', 'team fortress 2', 'smite', 'splitgate', 'xdefiant', 'naraka'];
const online = (name) => { const n = String(name || '').toLowerCase(); return ONLINE.some((x) => n.startsWith(x) || n.includes(' ' + x) || n.includes(': ' + x)); };
const MAX = 2e9, KEEP = 5, FILES = 20000, NAME = 'RigWingman game saves', stamp = (d = new Date()) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`; }, STAMP = /^\d{4}-\d\d-\d\d \d\d-\d\d-\d\d( before restore)?$/;
module.exports = function makeSaves({ roots, prefs, savePrefs, pickFolder, openPath, DEMO, cloud, spare = null }) {
  const demo = DEMO ? require('./lib/demo').saves : null; let busy = false; const set = () => (prefs.saves ||= { to: null, auto: false });
  const from = (g) => { const r = roots()[g.root]; return r ? path.join(r, ...g.rel.split('/')) : null; }, home = () => set().to || null, box = (g) => path.join(home(), NAME, g.id);
  // Size and newest change. Links are never followed, so a copy cannot wander outside the game's own folder.
  async function weigh(dir) { let size = 0, at = 0, n = 0; const walk = async (d) => { for (const e of await fsp.readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isSymbolicLink()) continue; if (e.isDirectory()) await walk(p); else if (e.isFile()) { const s = await fsp.stat(p); size += s.size; at = Math.max(at, s.mtimeMs); if (++n > FILES || size > MAX) throw new Error('big'); } } }; try { await walk(dir); } catch (e) { if (e.message === 'big') return { size, at, n, big: true }; throw e; } return { size, at, n }; }
  async function copy(a, b) { await fsp.mkdir(b, { recursive: true }); for (const e of await fsp.readdir(a, { withFileTypes: true })) { if (e.isSymbolicLink()) continue; const x = path.join(a, e.name), y = path.join(b, e.name); if (e.isDirectory()) await copy(x, y); else if (e.isFile()) await fsp.copyFile(x, y); } }
  const copies = (g) => { if (!home()) return []; try { return fs.readdirSync(box(g), { withFileTypes: true }).filter((e) => e.isDirectory() && STAMP.test(e.name)).map((e) => e.name).sort().reverse(); } catch { return []; } };
  const one = (id) => { const g = LIST.find((x) => x.id === id); if (!g) throw new Error('Unknown game'); return g; };
  async function view() {
    if (DEMO) return { ...demo, auto: set().auto }; const list = [];
    for (const g of LIST) { const d = from(g); let w = null; try { if (d && fs.existsSync(d) && !fs.lstatSync(d).isSymbolicLink()) w = await weigh(d); } catch { /* cannot be read right now */ } const c = copies(g); if ((w && w.n) || c.length) list.push({ id: g.id, name: g.name, here: !!(w && w.n), size: w ? w.size : 0, at: w ? w.at : null, big: !!(w && w.big), copies: c }); }
    return { to: home(), auto: !!set().auto, list: list.sort((a, b) => (b.at || 0) - (a.at || 0)), cloud: cloud().filter((c) => { try { return fs.existsSync(c.path); } catch { return false; } }), known: LIST.length };
  }
  async function keep(id, tag = '') {
    const g = one(id), d = from(g); if (!home()) throw new Error('Choose where the copies go first.'); if (!d || !fs.existsSync(d)) throw new Error(`${g.name} has no saves on this PC.`); const w = await weigh(d); if (w.big) throw new Error(`${g.name} has more than 2 GB of saves, so RigWingman leaves it alone.`); if (!w.n) throw new Error(`${g.name} has no saves yet.`);
    const to = path.join(box(g), stamp() + tag), tmp = to + '.part'; await copy(d, tmp); await fsp.rename(tmp, to); for (const old of copies(g).filter((x) => !x.endsWith('restore')).slice(KEEP)) await fsp.rm(path.join(box(g), old), { recursive: true, force: true }); return to;
  }
  // New saves are written beside the old ones first and then change places with them, so a stop halfway never leaves half a save.
  // Without a folder for copies, the old ones are kept next to the app's own files instead.
  async function swap(g, write) {
    const d = from(g); if (!d) throw new Error('Windows did not say where that game keeps its saves.'); if (busy) throw new Error('Saves are still being copied.'); busy = true;
    try { if (fs.existsSync(d)) { if (home()) await keep(g.id, ' before restore').catch((e) => { if (!/no saves/.test(e.message)) throw e; }); else if (spare) { const to = path.join(spare(), g.id, stamp()); await copy(d, to); const l = fs.readdirSync(path.join(spare(), g.id)).sort(); for (const x of l.slice(0, -3)) await fsp.rm(path.join(spare(), g.id, x), { recursive: true, force: true }); } } const tmp = d + '.rigwingman-new', old = d + '.rigwingman-old'; await fsp.rm(tmp, { recursive: true, force: true }); await fsp.mkdir(tmp, { recursive: true }); try { await write(tmp); } catch (e) { await fsp.rm(tmp, { recursive: true, force: true }); throw e; } await fsp.rm(old, { recursive: true, force: true }); if (fs.existsSync(d)) await fsp.rename(d, old); try { await fsp.rename(tmp, d); } catch { if (fs.existsSync(old)) await fsp.rename(old, d); throw new Error('Windows did not allow it. Close the game and try again.'); } await fsp.rm(old, { recursive: true, force: true }); } finally { busy = false; }
  }
  return {
    LIST, view,
    async folder(p) { if (DEMO) return view(); const c = p ? cloud().find((x) => x.id === p) : null, d = c ? c.path : await pickFolder('Choose where RigWingman keeps your save copies'); if (!d) return view(); if (!fs.existsSync(d)) throw new Error('That folder is not there.'); set().to = d; savePrefs(); return view(); },
    auto(on) { set().auto = !!on; savePrefs(); return view(); },
    async backup(id) { if (DEMO) return view(); if (busy) throw new Error('Saves are still being copied.'); busy = true; try { if (id) await keep(String(id)); else { if (!home()) throw new Error('Choose where the copies go first.'); for (const g of LIST) { const d = from(g); if (d && fs.existsSync(d)) await keep(g.id).catch(() => {}); } } } finally { busy = false; } return view(); },
    async restore(id, when) {
      if (DEMO) return view(); const g = one(String(id)); when = String(when); if (!STAMP.test(when) || !copies(g).includes(when)) throw new Error('That copy is gone.'); await swap(g, (tmp) => copy(path.join(box(g), when), tmp)); return view();
    },
    // For the cloud: the save as a list of files, and the way back. Programs and links are left out on the way up and refused on the way down.
    async read(id, { max, skip }) { const g = one(String(id)), d = from(g), out = []; if (!d || !fs.existsSync(d)) return null; let size = 0; const walk = async (dir, rel) => { for (const e of await fsp.readdir(dir, { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isSymbolicLink() || skip(r)) continue; if (e.isDirectory()) await walk(path.join(dir, e.name), r); else if (e.isFile()) { const st = await fsp.stat(path.join(dir, e.name)); size += st.size; if (size > max || out.length > 5000) throw new Error(`The saves of ${g.name} are too big for the cloud.`); out.push({ path: r, data: await fsp.readFile(path.join(dir, e.name)), at: st.mtimeMs }); } } }; await walk(d, ''); return out.sort((a, b) => (a.path < b.path ? -1 : 1)); },
    async put(id, files) { const g = one(String(id)); await swap(g, async (tmp) => { const top = path.resolve(tmp) + path.sep; for (const f of files) { const to = path.resolve(tmp, ...f.path.split('/')); if (!to.startsWith(top)) throw new Error('This save does not belong there.'); await fsp.mkdir(path.dirname(to), { recursive: true }); await fsp.writeFile(to, f.data, { flag: 'wx' }); if (f.at > 0) await fsp.utimes(to, new Date(f.at), new Date(f.at)).catch(() => {}); } }); return view(); },
    here: () => LIST.filter((g) => { const d = from(g); try { return !!d && fs.existsSync(d) && !fs.lstatSync(d).isSymbolicLink(); } catch { return false; } }), byName: (name) => { const n = String(name || '').toLowerCase(); return LIST.filter((x) => n.includes(x.like)).sort((a, b) => b.like.length - a.like.length)[0] || null; },
    async open() { if (!home()) throw new Error('Choose a folder first.'); const d = path.join(home(), NAME); fs.mkdirSync(d, { recursive: true }); return openPath(d); },
    // Called when a game closes.
    async closed(name) { if (DEMO || !set().auto || !home()) return null; const n = String(name || '').toLowerCase(), g = LIST.filter((x) => n.includes(x.like)).sort((a, b) => b.like.length - a.like.length)[0]; if (!g) return null; try { await keep(g.id); return g.name; } catch { return null; } },
  };
};
Object.assign(module.exports, { LIST, online });
