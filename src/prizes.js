// Coins and the prize shop. Trophies pay coins, rarer ones pay more, and coins buy looks. They have no cash value and cannot be bought or sent.
// Everything here is decoration kept on this PC, so a changed file gives nobody any power over anyone else.
const G = require('./lib/gameset'), Q = require('./lib/quests'), W = require('./data/awards'), S = require('./lib/scenes'), SE = require('./lib/season');
const PAY = { bronze: 5, silver: 15, gold: 40, platinum: 120 };
// What a trophy is worth. If Steam says few players have it, it pays two or three times as much.
const worth = (tier, world) => PAY[tier] * (world != null && world < 1 ? 3 : world != null && world < 5 ? 2 : 1);
// Every month has three goals, picked by the calendar so that everyone gets the same ones.
const GOALS = [['games', 3, 'Play 3 different games', 60], ['games', 6, 'Play 6 different games', 120], ['days', 5, 'Play on 5 different days', 50], ['days', 12, 'Play on 12 different days', 120], ['hours', 8, 'Play for 8 hours', 60], ['hours', 25, 'Play for 25 hours', 130], ['long', 1, 'Play one game for 2 hours without stopping', 50], ['fresh', 1, 'Start a game you have never played', 90], ['stores', 2, 'Play games from 2 different stores', 70], ['cool', 3, 'Finish 3 hour-long sessions with your graphics card under 75\u00b0C', 90], ['weekend', 2, 'Play on 2 weekends', 70], ['short', 5, 'Finish 5 sessions under an hour', 60]];
const monthOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
function goalsFor(m, skip) { let n = 0; for (const c of m) n = (n * 33 + c.charCodeAt(0)) >>> 0; const out = [], pool = GOALS.map((g, i) => [g, i]); while (out.length < 3) { n = (n * 1103515245 + 12345) >>> 0; const k = (n >>> 8) % pool.length, [g, i] = pool.splice(k, 1)[0]; if (g[0] !== skip && !out.some((x) => x.stat === g[0])) out.push({ id: `${m}.${i}`, stat: g[0], need: g[1], text: g[2], coins: g[3] }); } return out; }
function monthStats(plays, m) {
  const mine = plays.filter((p) => monthOf(new Date(p.at)) === m), before = new Set(plays.filter((p) => monthOf(new Date(p.at)) < m).map((p) => p.id)), day = (p) => new Date(p.at).toDateString(), ends = (p) => { const d = new Date(p.at), w = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 1) % 7)); return w.toDateString(); };
  return { games: new Set(mine.map((p) => p.id)).size, days: new Set(mine.map(day)).size, hours: Math.floor(mine.reduce((n, p) => n + p.mins, 0) / 6) / 10, long: mine.filter((p) => p.mins >= 120).length, fresh: before.size ? new Set(mine.map((p) => p.id).filter((id) => !before.has(id))).size : 0, stores: new Set(mine.map((p) => String(p.id).split(':')[0])).size, cool: mine.filter((p) => p.mins >= 60 && p.gpuTemp != null && p.gpuTemp < 75).length, weekend: new Set(mine.filter((p) => [0, 6].includes(new Date(p.at).getDay())).map(ends)).size, short: mine.filter((p) => p.mins >= 5 && p.mins < 60).length };
}
module.exports = function makePrizes({ prefs, savePrefs, load, save, journey, facts, plays, rarity, send, notify, quiet, room = () => null, team = () => [], heat = () => true, DEMO }) {
  const skip = () => (heat() || plays().some((p) => p.gpuTemp != null) ? null : 'cool'); // a PC that shares no temperatures cannot win a goal about them
  const st = () => (prefs.prizes ||= { bought: {}, goals: {} }); let quests = DEMO ? require('./lib/demo').quests : load('quests.json', {});
  const nameOf = (g) => g.name || '', games = () => facts().games.filter((g) => nameOf(g));
  // The sample PC follows the same rules as a real one, so nothing it has reached is shown as still open.
  let sampled = false; const sample = () => { if (!DEMO || sampled) return; sampled = true; const now = Date.now(); for (const g of games()) { const q = Q.find(g.name); if (q) { const s = (quests[q.slug] = { ...quests[q.slug] }); Q.reached(g).forEach((id, i) => { s[id] ||= now - (i + 2) * 864e5; }); } } };
  // Trophies with names of their own.
  function check() {
    if (DEMO) return []; const now = Date.now(), news = [];
    for (const g of games()) { const q = Q.find(g.name); if (!q) continue; const s = (quests[q.slug] ||= {}); for (const id of Q.reached(g)) if (!s[id]) { s[id] = now; news.push({ game: q.title, name: q.names[Q.STEP.get(id).i], coins: Q.STEP.get(id).coins }); } }
    const m = monthOf(), have = monthStats(plays(), m); for (const g of goalsFor(m, skip())) if (!st().goals[g.id] && have[g.stat] >= g.need) { st().goals[g.id] = { at: now, coins: g.coins }; news.push({ game: 'This month', name: g.text, coins: g.coins }); }
    tend(); if (news.length) { save('quests.json', quests); savePrefs(); const first = !st().seen; st().seen = true; savePrefs(); const sum = news.reduce((n, x) => n + x.coins, 0); send('prizes', { count: news.length, coins: sum }); if (!first && !quiet()) notify(news.length === 1 ? `Trophy: ${news[0].name}` : `${news.length} trophies`, `${news[0].game}${news.length > 1 ? ' and more' : ''}. You earned ${sum} coins.`, 'journey'); }
    return news;
  }
  function earned() {
    sample(); let n = 0; const e = DEMO ? require('./lib/demo').earned : prefs.earned || {}; for (const a of W.list) if (e[a.id]) n += worth(a.tier);
    for (const [key, s] of Object.entries(journey.sets())) { const r = rarity(key); for (const id of Object.keys(s)) { const x = G.BY.get(id); if (x) n += worth(x.tier, G.world(r, x)); } }
    for (const s of Object.values(quests)) for (const id of Object.keys(s)) n += Q.STEP.has(id) ? Q.STEP.get(id).coins : 0; for (const g of Object.values(st().goals)) n += Math.min(200, +g.coins || 0); return n + gifts() + team().reduce((m, x) => m + x.coins, 0);
  }
  // ---- The season ----
  const se = () => (st().season ||= {}), care = () => (st().care ||= {}), step = (n) => SE.STEPS[n - 1], gifts = () => Object.values(se()).reduce((n, l) => n + Object.keys(l).reduce((m, k) => m + ((step(k) || {}).gift || {}).coins || m, 0), 0);
  // Looking after the PC counts once a week. The app saw each of these happen; nobody has to tick a box.
  function cared(id) { if (DEMO || !SE.CARE.some((c) => c[0] === id)) return; const k = `${SE.weekOf()}.${id}`; if (!care()[k]) { care()[k] = Date.now(); savePrefs(); } }
  function tend() { const week = Date.now() - 7 * 864e5, l = plays().filter((p) => p.at > week && p.mins >= 20 && (p.gpuTemp != null || p.cpuTemp != null)); if (l.length && l.every((p) => (p.gpuTemp || 0) < 87 && (p.cpuTemp || 0) < 92)) cared('cool'); if (room()) cared('room'); }
  function stamps() {
    const out = [], e = prefs.earned || {}, put = (at, pts) => out.push({ at: +at, pts }); for (const a of W.list) if (e[a.id]) put(e[a.id], worth(a.tier)); for (const s of Object.values(journey.sets())) for (const [id, at] of Object.entries(s)) { const x = G.BY.get(id); if (x) put(at, PAY[x.tier]); }
    for (const s of Object.values(quests)) for (const [id, at] of Object.entries(s)) if (Q.STEP.has(id)) put(at, Q.STEP.get(id).coins); for (const g of Object.values(st().goals)) put(g.at, 30); for (const [k, at] of Object.entries(care())) { const c = SE.CARE.find((x) => k.endsWith('.' + x[0])); if (c) put(at, c[2]); }
    for (const d of new Set(plays().filter((p) => p.mins >= 10).map((p) => new Date(p.at).toDateString()))) put(new Date(d).getTime() + 432e5, 10); for (const x of team()) put(x.at, x.pts); return out;
  }
  const seasons = () => (DEMO ? [{ ...SE.seasonOf(), got: 912, top: SE.STEPS.at(-1).need, step: 7, now: true, daysLeft: 47 }] : SE.fill(stamps())).map((s) => ({ ...s, steps: SE.STEPS.map((x) => ({ ...x, open: s.step >= x.n, taken: DEMO ? x.n < 5 : !!(se()[s.id] || {})[x.n] })), title: S.SCENES[s.scene.slice(3)], art: s.scene.slice(3) }));
  const won = (id) => { const fr = W.FRAMES.find((f) => 'fr-' + f.id === id && f.season != null); if (fr) return Object.entries(se()).some(([k, l]) => +k.slice(5) === fr.season + 1 && l[8]); const q = SE.NAMES.findIndex((x) => x[2] === id); if (q >= 0) return Object.entries(se()).some(([k, l]) => +k.slice(5) === q + 1 && l[SE.STEPS.length]); const i = S.MONTH.indexOf(id.slice(3)); if (i < 0) return false; const g = st().goals, y = new Set(Object.keys(g).map((k) => k.slice(0, 7)).filter((m) => +m.slice(5) === i + 1)); return [...y].some((m) => goalsFor(m).every((x) => g[x.id])); };
  const spent = () => W.PRIZES.reduce((n, p) => n + (st().bought[p.id] && !(st().free || {})[p.id] ? p.coins : 0), 0), owns = (id) => !!st().bought[id] || (/^(sc|fr)-/.test(id) && won(id));
  const api = {
    check, owns, goalsFor, cared, seasons,
    // Takes one step's gift. A pick names the prize, and only one that is not too dear and not yours yet.
    take(id, n, prize) {
      if (DEMO) throw new Error('This is a sample PC.'); const s = seasons().find((x) => x.id === String(id)), x = s && s.steps.find((y) => y.n === +n); if (!x || !x.open) throw new Error('Keep playing to reach that step.'); if (x.taken) throw new Error('You already have that one.'); let got = null;
      if (x.gift.kind === 'pick') { const p = W.PRIZES.find((y) => y.id === String(prize)); const left = W.PRIZES.filter((y) => y.coins <= x.gift.upTo && !owns(y.id)); if (left.length) { if (!p || !left.includes(p)) throw new Error(`Pick a prize worth up to ${x.gift.upTo} coins.`); st().bought[p.id] = Date.now(); (st().free ||= {})[p.id] = 1; got = p.name; } }
      (se()[s.id] ||= {})[x.n] = Date.now(); savePrefs(); return { ...api.view(), got };
    },
    view() {
      const all = earned(), m = monthOf(), have = DEMO ? { games: 2, days: 4, hours: 11, long: 1, fresh: 1, stores: 2, cool: 2, weekend: 1, short: 3 } : monthStats(plays(), m), left = all - spent(), now = new Date();
      return { coins: left, earned: all, prizes: W.PRIZES.map((p) => ({ ...p, own: owns(p.id), can: left >= p.coins })), pay: PAY, goals: goalsFor(m, skip()).map((g) => ({ ...g, have: Math.min(g.need, have[g.stat] || 0), done: !!st().goals[g.id] })), month: { scene: S.MONTH[now.getMonth()], name: S.SCENES[S.MONTH[now.getMonth()]], won: won('sc-' + S.MONTH[now.getMonth()]) }, daysLeft: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate(), games: Q.LIST.length, seasons: seasons(), care: SE.CARE.map(([id, text, pts]) => ({ id, text, pts, done: DEMO ? /saves|room|clean/.test(id) : !!care()[`${SE.weekOf()}.${id}`] })) };
    },
    buy(id) { const p = W.PRIZES.find((x) => x.id === String(id)); if (!p) throw new Error('That prize is gone.'); if (owns(p.id)) throw new Error('You already have it.'); if (earned() - spent() < p.coins) throw new Error('You need more coins. Play a game with RigWingman open to earn some.'); st().bought[p.id] = Date.now(); savePrefs(); return api.view(); },
    // All games, yours first.
    quests() { sample(); const mine = new Map(games().map((g) => [Q.find(g.name), g]).filter(([q]) => q)); return Q.LIST.map((q) => { const s = quests[q.slug] || {}, l = Q.view(q, mine.get(q), s); return { slug: q.slug, title: q.title, mine: mine.has(q), done: l.filter((x) => x.at).length, of: l.length, list: l }; }).sort((a, b) => b.mine - a.mine || b.done - a.done || a.title.localeCompare(b.title)); },
  };
  return api;
};
Object.assign(module.exports, { worth, goalsFor, monthStats, monthOf, PAY, GOALS });
