// Works out which achievements you have earned, using what is on this PC and Steam's live numbers for how rare each one is.
const W = require('./data/awards');
module.exports = function makeJourney({ prefs, savePrefs, load, save, send, notify, get, facts, DEMO, claim, friends, quiet }) {
  let rare = DEMO ? require('./lib/demo').rare : load('rare.json', {}), busy = false; const earned = () => (DEMO ? require('./lib/demo').earned : (prefs.earned ||= {}));
  const names = (x) => new Set([...String(x || '').matchAll(/<achievement closed="1">[\s\S]{0,3000}?<apiname><!\[CDATA\[([^\]]{1,200})\]\]>/g)].map((m) => m[1].toLowerCase()));
  // How rare is what you hold? If your Steam profile is private, only the commonest ones are counted, so this never overstates.
  function rate(list, got, mine) { const a = list.map((x) => ({ n: String(x.name).toLowerCase(), p: +x.percent })).filter((x) => x.p >= 0).sort((x, y) => y.p - x.p); if (!a.length) return null; const hold = mine && mine.size ? a.filter((x) => mine.has(x.n)) : a.slice(0, got), at = (q) => a[Math.min(a.length - 1, Math.max(0, Math.ceil(a.length * q) - 1))].p, n = (lim) => hold.filter((x) => x.p < lim).length; return { r20: n(20), r5: n(5), r1: n(1), best: hold.length ? Math.min(...hold.map((x) => x.p)) : null, p25: at(.25), p60: at(.6), p100: at(1), of: a.length }; }
  async function look() {
    if (busy || DEMO) return; busy = true; let miss = 0;
    try { const f = facts(), todo = f.steamGames.filter((g) => { const r = rare[g.id]; return !r || r.got !== g.got || Date.now() - r.at > 14 * 864e5; }).sort((a, b) => b.got - a.got).slice(0, 60);
      const extra = W.TITLES.filter(([id]) => !rare[id] && !todo.some((t) => t.id === id)).map(([id]) => ({ id, got: 0 }));
      for (const g of [...todo, ...extra]) { try { const j = await get(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${+g.id}`); const l = [].concat((j.achievementpercentages && j.achievementpercentages.achievements) || []), mine = g.got && f.steamId ? names(await get(`https://steamcommunity.com/profiles/${f.steamId}/stats/${+g.id}/?xml=1`, 'text').catch(() => '')) : null, r = rate(l, g.got, mine); rare[g.id] = { at: Date.now(), got: g.got, ...(r || {}) }; miss = 0; } catch { if (++miss > 4) break; } await new Promise((r) => setTimeout(r, 900)); }
      save('rare.json', rare); check(); } finally { busy = false; }
  }
  function stats() { const f = facts(), sum = (k) => f.steamGames.reduce((n, g) => n + ((rare[g.id] || {})[k] || 0), 0), s = { ...f.stats, rare20: sum('r20'), rare5: sum('r5'), rare1: sum('r1'), friends: friends() }; for (const g of f.steamGames) if (g.of) s['g_' + g.id] = Math.floor(g.got / g.of * 100); return s; }
  const xpOf = (e) => W.list.reduce((n, a) => n + (e[a.id] ? a.xp : 0), 0);
  function check() {
    const e = earned(); if (DEMO) return []; const s = stats(), news = []; for (let i = 0; i < 4; i++) { s.level = W.levelOf(xpOf(e)); const add = W.earned(s).filter((id) => !e[id]); if (!add.length) break; for (const id of add) { e[id] = Date.now(); news.push(id); } }
    if (news.length) { savePrefs(); send('awards', news); const a = W.list.find((x) => x.id === news[0]); if (prefs.journeySeen && !quiet()) notify(news.length === 1 ? `Achievement: ${a.name}` : `${news.length} achievements unlocked`, news.length === 1 ? a.text : `Including ${a.name}.`, 'journey'); prefs.journeySeen = true; savePrefs(); }
    claim(Object.keys(e)).catch(() => {}); return news;
  }
  return { check, look, view(stats2) { const e = earned(), s = DEMO ? require('./lib/demo').awardStats : { ...stats() }, xp = xpOf(e), level = W.levelOf(xp); s.level = level; return { list: W.list.map((a) => { const r = a.appid ? rare[a.appid] : null; return { ...a, have: Math.min(a.need, s[a.stat] || 0), at: e[a.id] || null, world: r ? { 25: r.p25, 60: r.p60, 100: r.p100 }[a.need] ?? null : null, players: stats2 && stats2.players >= 50 ? ((stats2.have || {})[a.id] || 0) / stats2.players * 100 : null }; }), xp, level, floor: W.xpFor(level), next: W.xpFor(level + 1), avatars: W.AVATARS.map((v) => ({ ...v, open: level >= v.level && (!v.award || !!e[v.award]), need: v.award ? W.list.find((a) => a.id === v.award) : null })), rarest: Object.values(rare).map((r) => r.best).filter((x) => x != null).sort((a, b) => a - b)[0] ?? null }; }, names, rate };
};
