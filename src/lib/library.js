// Reads Steam's own files, works out how to start each game, and turns play sessions into results.
const path = require('path');
const STORES = { steam: 'Steam', xbox: 'Xbox', epic: 'Epic Games', gog: 'GOG', ubisoft: 'Ubisoft', ea: 'EA', battlenet: 'Battle.net', riot: 'Riot', other: 'Other games' };
// Valve's settings format: quoted keys, quoted values and nested braces.
function vdf(text) {
  const root = Object.create(null), stack = [root]; let key = null, m; const re = /"((?:[^"\\]|\\.)*)"|([{}])/g;
  while ((m = re.exec(text))) {
    const top = stack[stack.length - 1];
    if (m[2] === '{') { if (key == null || stack.length > 40) return root; const o = Object.create(null); top[key] = o; stack.push(o); key = null; }
    else if (m[2] === '}') { if (stack.length > 1) stack.pop(); key = null; }
    else { const s = m[1].replace(/\\(.)/g, '$1'); if (key == null) key = s.toLowerCase(); else { top[key] = s; key = null; } }
  }
  return root;
}
const dig = (o, ...keys) => keys.reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), o);
// The person who last signed in. Their login name is left out on purpose.
function steamUser(text) {
  const u = Object.entries(dig(vdf(text), 'users') || {}).filter(([id]) => /^7656\d{13}$/.test(id)).map(([id, x]) => ({ id, name: String(x.personaname || 'Steam player').slice(0, 40), recent: x.mostrecent === '1', at: +x.timestamp || 0 }));
  u.sort((a, b) => b.recent - a.recent || b.at - a.at); if (!u[0]) return null;
  return { id: u[0].id, name: u[0].name, folder: String(BigInt(u[0].id) - 76561197960265728n) };
}
function steamTimes(text) {
  const apps = dig(vdf(text), 'userlocalconfigstore', 'software', 'valve', 'steam', 'apps') || {}, out = {};
  for (const [id, x] of Object.entries(apps)) if (/^\d{1,10}$/.test(id) && x && typeof x === 'object') { const mins = +x.playtime || 0, last = +x.lastplayed || 0; if (mins || last) out[id] = { mins, last: last * 1000 }; }
  return out;
}
function steamAchievements(text) {
  let j; try { j = JSON.parse(text); } catch { return {}; }
  const out = {}, n = (v) => Math.max(0, Math.min(1e5, Math.round(+v || 0)));
  for (const row of [].concat((j && j.mapCache) || [])) { const x = Array.isArray(row) ? row[1] : row; if (x && /^\d{1,10}$/.test(x.appid) && n(x.total) > 0) out[x.appid] = { got: Math.min(n(x.unlocked), n(x.total)), of: n(x.total) }; }
  return out;
}
const SAFE = /^[\w.:!-]{1,200}$/;
// Every start command is rebuilt here from checked pieces. Nothing found on disk is run as it was written.
function launch(g) {
  const id = String(g.id || ''), key = String(g.key || ''), ok = (v) => SAFE.test(v), url = (u) => ({ url: u });
  if (g.store === 'steam') return /^\d{1,10}$/.test(id) ? url('steam://rungameid/' + id) : null;
  if (g.store === 'epic') return ok(key) ? url(`com.epicgames.launcher://apps/${key.split(':').map(encodeURIComponent).join('%3A')}?action=launch&silent=true`) : null;
  if (g.store === 'ubisoft') return /^\d{1,8}$/.test(id) ? url(`uplay://launch/${id}/0`) : null;
  if (g.store === 'ea') return ok(key) ? url('origin2://game/launch?offerIds=' + encodeURIComponent(key)) : exe(g);
  if (g.store === 'battlenet') return BNET[id] ? url('battlenet://' + BNET[id]) : null;
  if (g.store === 'xbox') return /^[\w.-]{3,120}![\w.-]{1,64}$/.test(key) ? { app: key } : null;
  if (g.store === 'riot') return ok(id) && ok(key) && g.exe && /\\RiotClientServices\.exe$/i.test(path.win32.normalize(g.exe)) ? { exe: path.win32.normalize(g.exe), args: ['--launch-product=' + id, '--launch-patchline=' + key] } : null;
  return exe(g);
}
function exe(g) {
  const f = path.win32.normalize(String(g.exe || ''));
  // Local drives only, so a planted entry cannot point at a program on someone else's computer.
  return /^[a-z]:\\[^<>"|?*\0]+\.exe$/i.test(f) ? { exe: f, args: [] } : null;
}
const BNET = { prometheus: 'Pro', wow: 'WoW', wow_classic: 'WoW', hs_beta: 'WTCG', diablo3: 'D3', fenris: 'Fen', osi: 'OSI', s1: 'S1', s2: 'S2', heroes: 'Hero', auks: 'AUKS', odin: 'ODIN', w3: 'W3' };
const plain = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[™®©\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/\b(standard|deluxe|ultimate|gold|premium|definitive|complete|game of the year|goty) edition\b|\bedition\b|\bfor windows\b|\bpc\b|\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const sameGame = (a, b) => { const x = plain(a); return x.length > 1 && x === plain(b); };
// The closest title in a list of search results: the same name, or the same words in another form (II for 2, no subtitle).
const loose = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[™®©\u0300-\u036f'’]/g, '').replace(/\b(the|a|of|and|edition|remastered|deluxe|ultimate|standard|definitive|complete)\b/g, ' ').replace(/\biii\b/g, '3').replace(/\bii\b/g, '2').replace(/\biv\b/g, '4').replace(/\bvi\b/g, '6').replace(/\bvii\b/g, '7').replace(/\bv\b/g, '5').split(/[^a-z0-9]+/).filter(Boolean);
function bestMatch(name, items) {
  const same = items.find((i) => sameGame(i.name, name)); if (same) return same; const a = loose(name); if (!a.length) return null; const nums = (w) => w.filter((x) => /^\d+$/.test(x)).join();
  let best = null, top = 0; for (const i of items) { const b = loose(i.name), both = a.filter((w) => b.includes(w)).length, s = both / Math.max(a.length, b.length); if (nums(a) === nums(b) && s > top && !/soundtrack|demo|dlc|pack|playtest|season pass/i.test(i.name)) { top = s; best = i; } } return top >= .74 ? best : null;
}
// What xbl.io sends for an account. It is unofficial, so nothing about its shape is taken for granted.
function settingsOf(j) {
  const s = {}; const walk = (o, d) => { if (!o || typeof o !== 'object' || d > 6) return; if (typeof o.id === 'string' && 'value' in o) s[o.id.toLowerCase()] = String(o.value); for (const v of Object.values(o)) walk(v, d + 1); }; walk(j, 0); return s;
}
const setting = (j, k) => settingsOf(j)[k];
function xboxAccount(j) {
  const s = settingsOf(j), name = s.gamertag || s.moderngamertag || s.gamedisplayname; if (!name) return null;
  return { name: name.slice(0, 40), score: Math.max(0, Math.min(1e8, parseInt(s.gamerscore, 10) || 0)) };
}
// Xbox sends its picture links without https. Its own secure address has the same pictures. Nothing but Xbox and the Microsoft Store is let through.
function xboxArt(v) { try { const u = new URL(String(v || '')); u.protocol = 'https:'; if (u.hostname === 'images-eds.xboxlive.com') u.hostname = 'images-eds-ssl.xboxlive.com'; return u.href.length < 900 && !u.port && !u.username && (/^[a-z0-9-]+\.xboxlive\.com$/.test(u.hostname) || u.hostname === 'store-images.s-microsoft.com') ? u.href : null; } catch { return null; } }
// The launcher is what Windows sees running, the game is what you played.
const realName = (n) => String(n || '').slice(0, 90).replace(/^Minecraft:? (Launcher|for Windows|Java (and|&) Bedrock Edition.*)$/i, 'Minecraft');
function xboxTitles(j) {
  const list = [].concat((j && (j.titles || (j.content && j.content.titles))) || []), n = (v) => Math.max(0, Math.min(1e6, Math.round(+v || 0)));
  return list.filter((t) => t && t.name && t.achievement).slice(0, 500).map((t) => ({ name: realName(t.name), art: xboxArt(t.displayImage), got: n(t.achievement.currentAchievements), score: n(t.achievement.currentGamerscore), max: n(t.achievement.totalGamerscore), last: Date.parse((t.titleHistory || {}).lastTimePlayed) || 0 }));
}
// Turns the readings taken while a game ran into one row.
function sessionRow(id, from, to, seen, judged) {
  const r = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v)), st = judged.stats || {};
  return { id, at: from, mins: Math.max(1, Math.round((to - from) / 6e4)), cpuTemp: r(st.cpuTemp), gpuTemp: r(st.gpuTemp), cpuLoad: r(st.cpuLoad), gpuLoad: r(st.gpuLoad), fps: r(st.fps), low: r(st.low), limit: judged.part || null, title: judged.title, tips: (judged.side || []).slice(0, 4), n: seen };
}
module.exports = { STORES, vdf, steamUser, steamTimes, steamAchievements, launch, plain, sameGame, bestMatch, xboxAccount, setting, realName, xboxArt, xboxTitles, sessionRow };
