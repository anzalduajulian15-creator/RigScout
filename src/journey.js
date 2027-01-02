// Works out which achievements you have earned, using what is on this PC and Steam's live numbers for how rare each one is.
// Every game gets a set of its own (lib/gameset.js), so there is always something to earn, even in a game that came out today.
const W = require('./data/awards'), G = require('./lib/gameset'), SO = require('./lib/steamown'), TITLES = require('./data/titles'), BYSLUG = new Map(TITLES.map((t) => [G.slug(t), t]));
module.exports = function makeJourney({ prefs, savePrefs, load, save, send, notify, get, facts, DEMO, claim, talk, quiet, owns = () => false }) {
  const demo = DEMO ? require('./lib/demo') : null; let rare = DEMO ? demo.rare : load('rare.json', {}), sets = DEMO ? demo.sets : load('sets.json', {}), names = DEMO ? {} : load('names.json', {}), busy = false;
  const earned = () => (DEMO ? demo.earned : (prefs.earned ||= {})), picture = (appid) => (appid && !DEMO ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg` : null);
  const owned = (x) => new Set([...String(x || '').matchAll(/<achievement closed="1">[\s\S]{0,3000}?<apiname><!\[CDATA\[([^\]]{1,200})\]\]>/g)].map((m) => m[1].toLowerCase()));
  // How rare is what you hold? If your Steam profile is private, only the commonest ones are counted, so this never overstates.
  function rate(list, got, mine) { const a = list.map((x) => ({ n: String(x.name).toLowerCase(), p: +x.percent })).filter((x) => x.p >= 0).sort((x, y) => y.p - x.p); if (!a.length) return null; const hold = mine && mine.size ? a.filter((x) => mine.has(x.n)) : a.slice(0, got), at = (q) => a[Math.min(a.length - 1, Math.max(0, Math.ceil(a.length * q) - 1))].p, n = (lim) => hold.filter((x) => x.p < lim).length; return { r20: n(20), r5: n(5), r1: n(1), best: hold.length ? Math.min(...hold.map((x) => x.p)) : null, p10: at(.1), p25: at(.25), p50: at(.5), p75: at(.75), p100: at(1), of: a.length }; }
  const percent = async (id) => { const j = await get(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${+id}`); return [].concat((j.achievementpercentages && j.achievementpercentages.achievements) || []); };
  async function look() {
    if (busy || DEMO) return; busy = true; let miss = 0;
    try {
      const f = facts(), todo = f.steamGames.filter((g) => { const r = rare[g.id]; return !r || r.p10 === undefined && r.of || r.got !== g.got || Date.now() - r.at > 14 * 864e5; }).sort((a, b) => b.got - a.got).slice(0, 60);
      for (const g of todo) { try { const l = await percent(g.id), mine = g.got && f.steamId ? owned(await get(`https://steamcommunity.com/profiles/${f.steamId}/stats/${+g.id}/?xml=1`, 'text').catch(() => '')) : null; rare[g.id] = { at: Date.now(), got: g.got, ...(rate(l, g.got, mine) || {}) }; miss = 0; } catch { if (++miss > 4) break; } await new Promise((r) => setTimeout(r, 900)); }
      save('rare.json', rare); await learn(f.games.filter((g) => g.appid && !g.name).map((g) => g.appid).slice(0, 80)); check();
    } finally { busy = false; }
  }
  // Steam's files list old games by number only, so ask the store what they are called.
  async function learn(ids) { let miss = 0; for (const id of ids) { if (names[id] !== undefined || DEMO) continue; try { const j = await get(`https://store.steampowered.com/api/appdetails?appids=${+id}&filters=basic`), d = j && j[id]; names[id] = d && d.success && d.data ? String(d.data.name).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 90) : null; miss = 0; } catch { if (++miss > 2) break; } await new Promise((r) => setTimeout(r, 1300)); } if (!DEMO) save('names.json', names); }
  const world = (g) => (g.appid ? rare[g.appid] : null), list = () => facts().games.map((g) => ({ ...g, ...(world(g) ? { r20: world(g).r20, r5: world(g).r5, r1: world(g).r1 } : {}), name: g.name || names[g.appid] || '' }));
  const nameOf = (key) => { const own = facts().games.find((g) => g.key === key && g.name); return own ? own.name : key[0] === 's' ? names[key.slice(1)] || null : BYSLUG.get(key.slice(2)) || null; };
  const xpOf = (e) => W.list.reduce((n, a) => n + (e[a.id] ? a.xp : 0), 0) + Object.values(sets).reduce((n, s) => n + Object.keys(s).reduce((m, id) => m + (G.BY.has(id) ? G.BY.get(id).xp : 0), 0), 0);
  function stats() {
    const f = facts(), sum = (k) => f.steamGames.reduce((n, g) => n + ((rare[g.id] || {})[k] || 0), 0), all = Object.values(sets), has = (id) => all.filter((s) => s[id]).length;
    return { ...f.stats, rare20: sum('r20'), rare5: sum('r5'), rare1: sum('r1'), ...talk(), setGames: all.filter((s) => Object.keys(s).length).length, setSteps: all.reduce((n, s) => n + Object.keys(s).length, 0), setPerfect: has('p100'), setDeep: has('h100'), setPlat: all.reduce((n, s) => n + Object.keys(s).filter((id) => (G.BY.get(id) || {}).tier === 'platinum').length, 0) };
  }
  function check() {
    const e = earned(); if (DEMO) return []; const news = [], now = Date.now();
    for (const g of list()) { const s = sets[g.key] || {}; let hit = false; for (const id of G.reached(g)) if (!s[id]) { s[id] = now; hit = true; news.push({ ...G.award(g.key, g.name, G.BY.get(id)) }); } if (hit) sets[g.key] = s; }
    for (let i = 0; i < 4; i++) { const s = stats(); s.level = W.levelOf(xpOf(e)); const add = W.earned(s).filter((id) => !e[id]); if (!add.length) break; for (const id of add) { e[id] = now; news.push(W.list.find((a) => a.id === id)); } }
    if (news.length) { save('sets.json', sets); savePrefs(); const top = [...news].sort((a, b) => b.xp - a.xp)[0]; send('awards', { count: news.length, name: top.name, game: top.game || null }); if (prefs.journeySeen && !quiet()) notify(news.length === 1 ? `Achievement: ${top.name}` : `${news.length} achievements unlocked`, news.length === 1 ? (top.game ? `${top.game}: ${top.text}` : top.text) : `Including ${top.name}${top.game ? ` in ${top.game}` : ''}.`, 'journey'); prefs.journeySeen = true; savePrefs(); }
    claim(Object.keys(e), sets).catch(() => {}); return news;
  }
  const full = (g, s) => { const got = sets[g.key] || {}, r = world(g), w = G.world(r, s); return G.award(g.key, g.name, s, { at: got[s.id] || null, have: Math.min(s.need, Math.floor(g[s.stat] || 0)), world: w, appid: g.appid || null }); };
  // Steps nobody can reach are marked, such as percentages in a game that has no achievements to count.
  const countable = (g, s) => (s.stat === 'pct' ? g.pct != null : /^r\d/.test(s.stat) ? !!(world(g) && world(g).of) : true);
  async function set(key, name) {
    if (!G.KEY.test(key)) throw new Error('Unknown game'); let g = list().find((x) => x.key === key), mine = !!g; if (!g) g = { key, appid: key[0] === 's' ? key.slice(1) : null, name: '', hours: 0, days: 0, longest: 0 };
    if (g.appid && !g.name) { await learn([g.appid]); g.name = names[g.appid] || ''; } g.name = g.name || BYSLUG.get(key.slice(2)) || String(name || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 90) || 'This game';
    if (g.appid && !DEMO && (!rare[g.appid] || rare[g.appid].p10 === undefined)) { try { const l = await percent(g.appid); rare[g.appid] = { at: 0, got: 0, ...(rate(l, 0, null) || {}) }; } catch { /* shown without rarity */ } }
    const steps = G.STEPS.map((s) => ({ ...full(g, s), counts: mine ? countable(g, s) : true })); return { key, name: g.name, mine, picture: picture(g.appid), hours: Math.round((g.hours || 0) * 10) / 10, pct: g.pct ?? null, steps, own: await own(g).catch(() => null) };
  }
  // The game's own achievements. Steam only shares them when your game details are public, and then only for games you have.
  async function own(g) {
    if (DEMO) return demo.own[g.key] || null; const id = facts().steamId; if (!g.appid || !id || g.pct == null) return null;
    const list = SO.read(await get(`https://steamcommunity.com/profiles/${id}/stats/${+g.appid}/?xml=1`, 'text')); return list.length ? { list: SO.sort(list, await percent(g.appid).catch(() => [])) } : { list: [], shut: true };
  }
  // Games to look up: yours first, then the well-known list, then anything Steam sells.
  async function find(q) {
    q = String(q || '').trim().slice(0, 60); if (q.length < 2) return []; const s = G.slug(q), hit = (n) => G.slug(n).includes(s), out = new Map(), put = (key, name, appid, mine) => { if (key && s && !out.has(key) && ![...out.values()].some((x) => G.slug(x.name) === G.slug(name))) out.set(key, { key, name, picture: picture(appid), mine: !!mine }); };
    for (const g of list().filter((x) => x.name && hit(x.name)).slice(0, 8)) put(g.key, g.name, g.appid, true);
    if (!DEMO && process.env.RIGSCOUT_TEST !== '1') try { const r = await get('https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=' + encodeURIComponent(q)); for (const x of (r.items || []).filter((y) => y.type === 'app').slice(0, 10)) { names[x.id] = String(x.name).slice(0, 90); put('s' + x.id, names[x.id], x.id); } } catch { /* the list below still works */ }
    for (const t of TITLES.filter(hit).slice(0, 10)) put('n-' + G.slug(t), t, null); return [...out.values()].slice(0, 14);
  }
  // Turns award ids from another player into names. Unknown games stay "A game", so nobody can write their own text here.
  async function describe(ids, ask) { const p = ids.map((id) => [id, G.parse(id)]); if (ask) await learn([...new Set(p.filter(([, x]) => x && x.key[0] === 's' && !nameOf(x.key)).map(([, x]) => x.key.slice(1)))].slice(0, 12)); return p.map(([id, x]) => { if (!x) return W.list.find((a) => a.id === id) || null; return G.award(x.key, nameOf(x.key) || 'A game', x.step); }).filter(Boolean); }
  const view = (stats2) => {
    const e = earned(), s = { ...stats(), ...(DEMO ? demo.awardStats : {}) }, xp = xpOf(e), level = W.levelOf(xp), sup = !!(stats2 && stats2.supporter), open = (x) => W.isOpen(x, level, (id) => e[id], sup, owns), need = (x) => (x.award ? W.list.find((a) => a.id === x.award) : null); s.level = level;
    const games = list().filter((g) => g.name || sets[g.key]).map((g) => ({ key: g.key, name: g.name || `Steam game ${g.appid}`, picture: picture(g.appid), done: Object.keys(sets[g.key] || {}).length, of: G.STEPS.filter((q) => countable(g, q)).length, hours: Math.round((g.hours || 0) * 10) / 10, pct: g.pct ?? null, last: Math.max(0, ...Object.values(sets[g.key] || {})) })).sort((a, b) => b.done - a.done || b.hours - a.hours);
    const near = list().filter((g) => g.name).flatMap((g) => G.STEPS.filter((q) => !(sets[g.key] || {})[q.id] && countable(g, q) && (g[q.stat] || 0) > 0 && q.need > 1).map((q) => full(g, q))).map((a) => ({ ...a, part: a.have / a.need })).filter((a) => a.part >= .4 && a.part < 1).sort((a, b) => b.part - a.part).slice(0, 14);
    const best = Object.entries(sets).flatMap(([key, x]) => Object.entries(x).map(([id, at]) => ({ key, id, at }))).filter((x) => G.BY.has(x.id)).sort((a, b) => G.BY.get(b.id).xp - G.BY.get(a.id).xp || b.at - a.at), make = (x) => G.award(x.key, nameOf(x.key) || 'A game', G.BY.get(x.id), { at: x.at, have: G.BY.get(x.id).need, world: G.world(rare[x.key.slice(1)], G.BY.get(x.id)) });
    return { list: W.list.map((a) => ({ ...a, have: Math.min(a.need, s[a.stat] || 0), at: e[a.id] || null, world: null, players: stats2 && stats2.players >= 50 ? ((stats2.have || {})[a.id] || 0) / stats2.players * 100 : null })), games, near, best: best.slice(0, 80).map(make), recent: [...best].sort((a, b) => b.at - a.at).slice(0, 60).map(make), gameCount: best.length, tiers: best.reduce((n, x) => { const t = G.BY.get(x.id).tier; n[t] = (n[t] || 0) + 1; return n; }, {}), steps: G.STEPS.length, xp, level, rank: W.rankOf(level), top: W.TOP, floor: W.xpFor(level), next: W.xpFor(level + 1), supporter: sup,
      frames: W.FRAMES.map((f) => ({ ...f, prize: f.coins || f.season != null, own: !(f.coins || f.season != null) || owns('fr-' + f.id) })), avatars: W.AVATARS.map((v) => ({ ...v, open: open(v), need: need(v) })), emotes: W.EMOTES.map((v) => ({ ...v, open: open(v), need: need(v) })), stickers: W.STICKERS.map(([id, name, coins]) => ({ id, name, coins, open: owns('st-' + id) })), looks: W.KEYS.map((v) => ({ ...v, open: open(v), need: need(v) })) };
  };
  // Is this emote, avatar or keyboard yours to use?
  const mayUse = (kind, id, sup) => { const x = W[kind].find((y) => y.id === id), e = earned(); return !!x && W.isOpen(x, W.levelOf(xpOf(e)), (a) => e[a], sup, owns); };
  return { level: () => W.levelOf(xpOf(earned())), check, look, view, set, find, describe, mayUse, names: owned, rate, sets: () => sets, rarity: (key) => (key[0] === 's' ? rare[key.slice(1)] || null : null) };
};
