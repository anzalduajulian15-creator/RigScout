// What RigWingman knows about Thunderstore mods: which games, how to read the public list piece by piece, and where each file of a mod belongs.
const word = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>]/g, ' ').trim().slice(0, n);
// Games people play together by choice, where mods are welcome and no anti-cheat is running.
const GAMES = [['lethal-company', 'Lethal Company', /^lethal company$/i], ['valheim', 'Valheim', /^valheim$/i], ['riskofrain2', 'Risk of Rain 2', /^risk of rain 2$/i], ['repo', 'R.E.P.O.', /^r\.?e\.?p\.?o\.?$/i], ['peak', 'PEAK', /^peak$/i], ['content-warning', 'Content Warning', /^content warning$/i], ['hollow-knight-silksong', 'Hollow Knight: Silksong', /^hollow knight:? silksong$/i], ['inscryption', 'Inscryption', /^inscryption$/i], ['gtfo', 'GTFO', /^gtfo$/i], ['sons-of-the-forest', 'Sons of the Forest', /^sons of the forest$/i]];
const gameOf = (name) => GAMES.find((g) => g[2].test(String(name || '').replace(/[\u2122\u00ae\u00a9]/g, '').trim())) || null;
const FULL = /^[A-Za-z0-9_]{1,64}-[A-Za-z0-9_]{1,128}$/, VER = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/, DEP = /^([A-Za-z0-9_]{1,64}-[A-Za-z0-9_]{1,128})-(\d{1,6}\.\d{1,6}\.\d{1,6})$/;
// Thunderstore moves its files between servers of its own, such as gcdn and ccdn. Any of those is fine, and nothing else is.
const OURS = /^(?:[a-z]{1,3}cdn\.)?thunderstore\.io$/; let files = 'ccdn'; const shelf = () => `https://${files}.thunderstore.io/live/repository/icons/`;
// Other mod managers are listed as if they were mods. They do not belong in a game.
const MANAGER = /-(r2modman\w*|GaleModManager|ThunderstoreModManager)$/i;
// One entry of the list, cut down to what the page needs. Anything odd, hidden or adult is left out.
const picOf = (u) => { const m = /^https:\/\/([a-z]{1,3}cdn)\.thunderstore\.io\/live\/repository\/icons\/([\w.-]{3,260}\.png)$/.exec(u || ''); if (!m) return null; files = m[1]; return m[2]; };
function brief(p) {
  if (!p || typeof p !== 'object' || !FULL.test(p.full_name || '') || p.is_deprecated || p.has_nsfw_content || MANAGER.test(p.full_name)) return null; const v = (Array.isArray(p.versions) ? p.versions : []).find((x) => x && x.is_active !== false && VER.test(x.version_number || '')); if (!v) return null; const [owner, name] = [p.full_name.slice(0, p.full_name.indexOf('-')), p.full_name.slice(p.full_name.indexOf('-') + 1)];
  const deps = (Array.isArray(v.dependencies) ? v.dependencies : []).map((d) => DEP.exec(String(d))).filter(Boolean).map((m) => m[1]).slice(0, 60), size = Number.isFinite(+v.file_size) ? Math.max(0, +v.file_size) : 0;
  return { id: p.full_name, name: word(name.replace(/_/g, ' '), 90), by: word(owner.replace(/_/g, ' '), 40), about: word(v.description, 200), v: v.version_number, deps, size, downloads: (p.versions || []).reduce((n, x) => n + Math.max(0, +(x && x.downloads) || 0), 0), pic: picOf(v.icon), tools: (Array.isArray(p.categories) ? p.categories : []).some((c) => /^modpacks$/i.test(c)) };
}
const link = (m) => `https://thunderstore.io/package/download/${m.id.replace('-', '/')}/${m.v}/`;
// The list of a big game holds hundreds of megabytes of text. This reads it as it arrives and keeps one entry at a time in memory.
// An entry larger than the limit (a mod with thousands of old versions) is left out, and the list goes on.
function reader(each, most = 16e6) {
  let depth = 0, inText = false, esc = false, from = -1, parts = [], size = 0, bad = 0, fat = 0;
  return { push(s) {
    let start = from >= 0 ? 0 : -1; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (inText) { if (esc) esc = false; else if (c === 92) esc = true; else if (c === 34) inText = false; continue; }
      if (c === 34) inText = true; else if (c === 123) { if (depth++ === 0) { from = start = i; parts = []; size = 0; } } else if (c === 125) { if (--depth < 0) throw new Error('The list from Thunderstore could not be read.'); if (depth === 0 && from >= 0) { const piece = s.slice(start, i + 1); let o = null; if (size + piece.length > most) fat++; else try { o = JSON.parse(parts.join('') + piece); } catch { bad++; } from = start = -1; parts = []; size = 0; if (o) each(o); } } }
    if (from >= 0) { const piece = s.slice(start); size += piece.length; if (size <= most) parts.push(piece); else parts = []; }
  }, end() { if (depth !== 0 || bad > 50) throw new Error('The list from Thunderstore stopped early. Try again.'); return { fat }; } };
}
// Results come in pages of 30, so a game with thousands of mods never puts more than 30 pictures on the screen.
const PAGE = 30;
function find(list, q, page = 0) { const w = word(q, 60).toLowerCase().split(/\s+/).filter(Boolean), hits = list.filter((m) => { const t = `${m.name} ${m.by} ${m.about}`.toLowerCase().replace(/[_-]/g, ' '); return w.every((x) => t.includes(x)); }).map((m) => [m, w.length && m.name.toLowerCase().replace(/\s/g, '').startsWith(w.join('')) ? 1 : 0]).sort((a, b) => b[1] - a[1] || b[0].downloads - a[0].downloads), total = hits.length, last = Math.max(0, Math.ceil(total / PAGE) - 1), at = Math.min(last, Math.max(0, Math.floor(+page) || 0)); return { list: hits.slice(at * PAGE, (at + 1) * PAGE).map((x) => x[0]), total, page: at, last }; }
// A mod and everything it cannot run without, loaders first. Unknown helpers stop it, because a half-installed mod breaks the game.
function plan(byId, id, have = {}) {
  const out = [], seen = new Set(), walk = (x) => { if (seen.has(x)) return; seen.add(x); const m = byId.get(x); if (!m) { if (have[x]) return; throw new Error(`It needs ${x.replace('-', ', ').replace(/_/g, ' ')}, which Thunderstore no longer offers, so nothing was added.`); } for (const d of m.deps) walk(d); if (!have[x] || have[x].v !== m.v) out.push(m); if (out.length > 80) throw new Error('This pack is too big to add safely from here.'); }; walk(id); return out;
}
// Where does each file go? Returns [[name in the zip, place in the game's folder]]. The loader itself is the only thing that may sit next to the game.
const LOADER = /^(BepInEx|denikson|bbepis|silksong_modding)-BepInExPack/;
const TOP = /^(manifest\.json|icon\.png|readme(\.md|\.txt)?|changelog(\.md|\.txt)?|license(\.md|\.txt)?)$/i;
// Shortcuts and folder settings can make Windows call a stranger's computer as soon as the folder is opened. No mod needs them.
const NEVER = /(^|\/)(desktop\.ini|autorun\.inf|thumbs\.db)$|\.(lnk|url|scf|library-ms|searchconnector-ms|website|pif|appref-ms|settingcontent-ms|diagcab|hta|reg|msi|msp|scr|cpl|vbs|vbe|jse|wsf|wsh|ps1|psm1|bat|cmd)$/i;
function places(id, names) {
  names = names.filter((n) => !NEVER.test(n));
  const base = names.map((n) => /^(.*?\/)?winhttp\.dll$/i.exec(n)).find(Boolean);
  if (base && LOADER.test(id)) { const d = (base[1] || '').toLowerCase(); return names.filter((n) => n.toLowerCase().startsWith(d)).map((n) => [n, n.slice(d.length)]).filter(([, t]) => /^(winhttp\.dll|doorstop_config\.ini|\.doorstop_version)$/i.test(t) || /^(BepInEx|doorstop_libs|dotnet|unstripped_corlib|corlibs)\//i.test(t)); }
  const out = []; for (const n of names) {
    let p = n.split('/'); if (p.length === 1 && TOP.test(p[0])) continue; const b = p.findIndex((x) => /^bepinex$/i.test(x)); if (b >= 0 && b < p.length - 1) p = p.slice(b + 1);
    const k = p.slice(0, -1).findIndex((x) => /^(plugins|patchers|core|monomod|config)$/i.test(x)), part = k >= 0 ? p[k].toLowerCase() : 'plugins', rest = k >= 0 ? p.slice(k + 1) : p; if (rest[0] && rest.length > 1 && rest[0].toLowerCase() === id.toLowerCase()) rest.shift();
    out.push([n, part === 'config' ? `BepInEx/config/${rest.join('/')}` : `BepInEx/${part}/${id}/${rest.join('/')}`]);
  } return out;
}
module.exports = { OURS, shelf, LOADER, GAMES, gameOf, brief, link, reader, find, plan, places, FULL, VER };
