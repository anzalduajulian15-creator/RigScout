// Top games on each platform. Steam's list is live. The others are published by PlayStation, Xbox and Nintendo and kept in
// src/data/charts.json, with a newer copy read from the project when there is one. It is text only.
const AT = ['steam', 'playstation', 'xbox', 'nintendo'], HOUR = 36e5;
const word = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>]/g, ' ').trim().slice(0, n), site = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(playstation|xbox|nintendo|steampowered)\.com$/.test(x.hostname) && !x.username && !x.port ? x.href : null; } catch { return null; } };
const SEARCH = { playstation: (n) => 'https://store.playstation.com/en-us/search/' + encodeURIComponent(n), xbox: (n) => 'https://www.xbox.com/en-US/search/results/games?q=' + encodeURIComponent(n), nintendo: (n) => 'https://www.nintendo.com/us/search/#q=' + encodeURIComponent(n) + '&p=1&cat=gme&sort=df' };
// Accepts only what the page can show safely.
function tidy(j) {
  const out = {}; if (!j || typeof j !== 'object') return out;
  for (const k of AT.slice(1)) { const c = j[k]; if (!c || !Array.isArray(c.lists)) continue; const lists = c.lists.slice(0, 4).map((l) => ({ name: word(l && l.name, 30), games: [].concat((l && l.games) || []).slice(0, 25).filter((g) => g && typeof g.n === 'string' && word(g.n, 80)).map((g) => ({ name: word(g.n, 80), mature: !!g.m })) })).filter((l) => l.games.length); if (lists.length) out[k] = { lists, what: word(c.what, 80), when: word(c.when, 30), from: word(c.from, 30), link: site(c.link) }; }
  return out;
}
// Which platform does this person play on most? Their own choice wins, then linked accounts and hours.
function favourite({ chosen, hours = {}, linked = [] }) { if (AT.includes(chosen)) return chosen; const top = AT.map((k) => [k, (hours[k] || 0) + (linked.includes(k) ? .5 : 0)]).sort((a, b) => b[1] - a[1])[0]; return top[1] > 0 ? top[0] : 'steam'; }
module.exports = function makeCharts({ get, load, save, prefs, savePrefs, ages, DEMO, REPO, usage, demoNames }) {
  let other = null, steam = null;
  async function others() { if (other && Date.now() - other.at < 6 * HOUR) return other.d; const own = tidy(require('./data/charts.json')); let d = own; if (!DEMO && process.env.RIGSCOUT_TEST !== '1') { try { const fresh = tidy(await get(`https://raw.githubusercontent.com/${REPO}/main/docs/charts.json`)); if (Object.keys(fresh).length) { d = { ...own, ...fresh }; save('charts.json', d); } } catch { const old = load('charts.json', null); if (old && old.playstation) d = old; } } other = { at: Date.now(), d }; return d; }
  async function top() {
    if (steam && Date.now() - steam.at < 2 * HOUR) return steam; if (DEMO) return (steam = { at: Date.now(), l: demoNames() });
    try {
      const j = await get('https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1/'), rows = [].concat((j && j.response && j.response.ranks) || []).filter((x) => +x.appid > 0).slice(0, 25), names = load('chartnames.json', {}); let miss = 0;
      for (const x of rows) { if (names[x.appid] || miss > 2) continue; try { const d = (await get(`https://store.steampowered.com/api/appdetails?appids=${+x.appid}&cc=us&l=en`))[x.appid]; if (d && d.success && d.data) { names[x.appid] = word(d.data.name, 80); ages.learn(x.appid, d.data); } miss = 0; } catch { miss++; } }
      save('chartnames.json', names); const l = rows.filter((x) => names[x.appid]).map((x) => ({ app: String(x.appid), name: names[x.appid], players: +x.peak_in_game || 0 })).sort((a, b) => b.players - a.players); if (!l.length) throw new Error('empty'); steam = { at: Date.now(), l }; save('topsteam.json', steam); return steam;
    } catch { const old = load('topsteam.json', null); return old && Array.isArray(old.l) ? { ...old, old: true } : { at: 0, l: [], off: true }; }
  }
  return {
    async view(at) {
      const u = await usage(), fav = favourite({ chosen: prefs.platform, ...u }), now = AT.includes(at) ? at : fav, age = ages.state(); let r;
      if (now === 'steam') { const s = await top(), rate = await ages.many(s.l.map((x) => x.app)); let over = 0; const games = s.l.filter((x) => { const k = ages.see(rate[x.app], x.name); if (k === 'mature') over++; return k === 'ok' || k === 'unrated'; }).map((x) => ({ name: x.name, app: x.app, players: x.players, pic: ages.see(rate[x.app], x.name) === 'ok' ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${x.app}/header.jpg` : null, link: `https://store.steampowered.com/app/${x.app}/` })); r = { lists: [{ name: 'Steam', games, over }], what: 'Most played on Steam, by most players at once in the last day', when: s.at ? new Date(s.at).toISOString() : null, from: 'Steam', link: 'https://store.steampowered.com/charts/mostplayed', note: s.off ? 'Steam could not be reached. Check your internet and try again.' : s.old ? 'You are seeing the last list RigWingman saved.' : null }; }
      else { const c = (await others())[now]; r = { ...c, lists: c.lists.map((l) => { const games = l.games.filter((g) => !g.mature || age.on); return { name: l.name, over: l.games.length - games.length, games: games.map((g) => ({ name: g.name, link: SEARCH[now](g.name) })) }; }) }; }
      return { at: now, fav, mine: prefs.platform || null, minor: age.minor, ...r };
    },
    pick(p) { if (AT.includes(p)) prefs.platform = p; else delete prefs.platform; savePrefs(); return true; },
  };
};
Object.assign(module.exports, { tidy, favourite, AT, SEARCH });
