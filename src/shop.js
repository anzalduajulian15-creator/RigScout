// A shop inside each store's page. RigWingman shows games and prices, the store's own app or site takes the payment,
// and RigWingman then waits for the game to appear in your library. It never sees a card, a password or a receipt.
const CS = 'https://www.cheapshark.com', NAMES = { steam: /^steam$/i, gog: /^gog$/i, epic: /^epic games/i, ubisoft: /^(uplay|ubisoft)/i, ea: /^(origin|ea)/i, battlenet: /^(blizzard|battle)/i };
const FRONT = { epic: 'https://store.epicgames.com/', gog: 'https://www.gog.com/games', ubisoft: 'https://store.ubisoft.com/', ea: 'https://www.ea.com/games', battlenet: 'https://shop.battle.net/', riot: 'https://www.riotgames.com/', steam: 'https://store.steampowered.com/' };
const usd = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.round(+v * 100) / 100 : null), word = (s, n = 100) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n), app = (v) => (/^[1-9]\d{0,9}$/.test(String(v ?? '')) ? String(v) : null);
module.exports = function makeShop({ get, open, list, load, save, send, notify, DEMO, steamHere, ages }) {
  let ids = null, seen = new Map(), wait = null, timer = null; const cache = new Map();
  async function storeIds() { if (ids) return ids; const j = await get(`${CS}/api/1.0/stores`), o = {}; for (const s of Array.isArray(j) ? j : []) if (+s.isActive === 1 && /^\d{1,3}$/.test(s.storeID)) for (const [k, re] of Object.entries(NAMES)) if (re.test(s.storeName) && !o[k]) o[k] = s.storeID; if (!Object.keys(o).length) throw new Error('No stores'); return (ids = o); }
  // Each item gets a number of its own. The page can only open items RigWingman itself listed.
  const keep = (x) => { const id = 's' + (seen.size + 1); seen.set(id, x); if (seen.size > 4000) seen = new Map([...seen].slice(-2000)); return { id, name: x.name, store: x.store, price: x.price, was: x.was, off: x.off, app: x.app || null, pic: x.app ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${x.app}/header.jpg` : null, rating: x.rating || null }; };
  const deal = (byId) => (d) => { const price = usd(d.salePrice), was = usd(d.normalPrice), store = byId[d.storeID]; return store && word(d.title) && price != null && /^[\w%+/=.-]{10,300}$/.test(d.dealID) ? { name: word(d.title), store, price, was: was > price ? was : null, off: was > price ? Math.round((1 - price / was) * 100) : 0, app: app(d.steamAppID), deal: d.dealID, rating: +d.steamRatingPercent > 0 ? +d.steamRatingPercent : null } : null; };
  async function cheap(store, more) { const s = await storeIds(), byId = Object.fromEntries(Object.entries(s).map(([k, v]) => [v, k])), pick = store === 'all' ? Object.values(s).join(',') : s[store]; if (!pick) return null; const j = await get(`${CS}/api/1.0/deals?storeID=${pick}&pageSize=30&${more}`), got = new Set(); return (Array.isArray(j) ? j : []).map(deal(byId)).filter((x) => x && !got.has(x.store + x.name) && got.add(x.store + x.name)); }
  const why = 'The price service could not be reached. You can still open the store below.', shown = async (l, more = {}) => { let over = 0; const got = await ages.many(l.map((x) => x.app)), items = []; for (const x of l) { const g = x.app ? got[x.app] : null, s = ages.see(g, x.name); if (s === 'mature') over++; if (s === 'never' || s === 'mature') continue; const k = keep(x); items.push({ ...k, pic: s === 'ok' ? k.pic : null, age: g ? g.label : null }); } return { items, over, minor: ages.state().minor, ...more }; };
  const api = {
    async top(store) {
      store = String(store); if (store === 'xbox' || store === 'riot') return { items: [], direct: true }; if (DEMO) return shown(require('./lib/demo').shop(store)); const hit = cache.get(store); if (hit && Date.now() - hit.at < 20 * 6e4) return shown(hit.l);
      try { const l = await cheap(store, 'onSale=1&sortBy=Deal%20Rating'); if (!l) return { items: [], direct: true }; cache.set(store, { at: Date.now(), l }); const all = load('shop.json', {}); all[store] = { at: Date.now(), l }; save('shop.json', all); return shown(l); } catch { const old = load('shop.json', {})[store]; return old && Array.isArray(old.l) ? shown(old.l, { saved: old.at }) : { items: [], note: why }; }
    },
    async find(store, q) {
      store = String(store); q = word(q, 60); if (q.length < 2) throw new Error('Type at least two letters.'); if (store === 'xbox' || store === 'riot') return { items: [], direct: true }; if (DEMO) return shown(require('./lib/demo').shop(store).filter((x) => x.name.toLowerCase().includes(q.toLowerCase())));
      if (store === 'steam') { const r = await get(`https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=${encodeURIComponent(q)}`); return shown((Array.isArray(r.items) ? r.items : []).filter((x) => x.type === 'app' && app(x.id)).slice(0, 24).map((x) => { const p = x.price || {}, price = x.price ? usd(p.final / 100) : 0, was = usd(p.initial / 100); return { name: word(x.name), store, app: String(x.id), price, was: was > price ? was : null, off: was > price ? Math.round((1 - price / was) * 100) : 0 }; })); }
      const l = await cheap(store, `title=${encodeURIComponent(q)}`).catch(() => { throw new Error(why); }); return l ? shown(l) : { items: [], direct: true };
    },
    // Only addresses built here are opened, each from a fixed pattern.
    async open(store, id, q) {
      store = String(store); const x = id ? seen.get(String(id)) : null; if (id && !x) throw new Error('That offer is gone. Look again.'); let url;
      if (x) url = x.store === 'steam' && x.app ? (steamHere() ? `steam://store/${x.app}` : `https://store.steampowered.com/app/${x.app}/`) : x.deal ? `${CS}/redirect?dealID=${/%/.test(x.deal) ? x.deal : encodeURIComponent(x.deal)}` : FRONT[x.store];
      else if (store === 'xbox') url = word(q, 60) ? `ms-windows-store://search/?query=${encodeURIComponent(word(q, 60))}` : 'ms-windows-store://navigatetopage/?Id=Gaming'; else if (Object.hasOwn(FRONT, store)) url = store === 'steam' && steamHere() ? 'steam://store' : FRONT[store]; else throw new Error('Unknown store');
      const before = new Set((await list()).map((g) => g.key)); if (!DEMO) await open(url); wait = { store: x ? x.store : store, name: x ? x.name : word(q, 60) || null, at: Date.now(), before }; clearInterval(timer); if (!DEMO) { timer = setInterval(() => api.look().catch(() => {}), 45000); timer.unref?.(); } return { waiting: api.waiting() };
    },
    waiting: () => (wait ? { store: wait.store, name: wait.name, at: wait.at } : null), stop() { wait = null; clearInterval(timer); return null; },
    // Called on a timer and whenever you come back to RigWingman after shopping.
    async look() { if (!wait) return null; if (Date.now() - wait.at > 3 * 36e5) return api.stop(); const w = wait, fresh = (await list(true)).filter((g) => !w.before.has(g.key) && (w.store === 'all' || g.store === w.store)); if (!fresh.length || wait !== w) return null; api.stop(); const g = fresh[0]; notify(`${g.name} is ready`, 'It is in your library. Press Play in RigWingman.', 'library'); send('shop-got', { key: g.key, name: g.name }); return g; },
  };
  return api;
};
