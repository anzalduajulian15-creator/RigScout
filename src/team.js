// This week with friends. Everyone who joined adds up, so one busy friend can carry a quiet one. Looks and coins only, and off until you join.
const S = require('./lib/season');
const QUESTS = [['days', [6, 11, 15], (n) => `Play on ${n} days together`], ['mins', [360, 780, 1200], (n) => `Play ${n / 60} hours together`], ['games', [4, 7, 10], (n) => `Play ${n} games together`]], GIFT = 60, TEAM = 4;
// The same quest for everyone in a week. Alone it is a small one, and it grows with the team.
const questOf = (week, size) => { let n = 0; for (const c of week) n = (n * 31 + c.charCodeAt(0)) >>> 0; const [stat, l, text] = QUESTS[n % QUESTS.length], need = l[Math.min(l.length, Math.max(1, size)) - 1]; return { stat, need, text: text(need) }; };
const stats = (plays, now = Date.now()) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const l = plays.filter((p) => p && p.mins > 0 && p.at >= +d && p.at <= now); return { days: Math.min(7, new Set(l.map((p) => new Date(p.at).toDateString())).size), mins: Math.min(10080, Math.round(l.reduce((n, p) => n + p.mins, 0))), games: Math.min(300, new Set(l.map((p) => p.id)).size) }; };
module.exports = ({ line, prefs, savePrefs, plays, rows, demo, DEMO, send = () => {} }) => {
  const P = () => (prefs.team ||= { on: false, done: {} }); let last = 0, seen = [], thanks = [];
  const count = (week, me, pals) => { const team = [{ name: 'You', me: true, ...me }, ...pals.slice(0, 12)], q = questOf(week, Math.min(TEAM, team.length) - 0), best = [team[0], ...team.slice(1).sort((a, b) => b[q.stat] - a[q.stat]).slice(0, TEAM - 1)], have = best.reduce((n, x) => n + x[q.stat], 0); return { ...q, have: Math.min(q.need, have), people: best.map((x) => ({ name: x.name, avatar: x.avatar, colour: x.colour, me: !!x.me, have: x[q.stat] })), done: have >= q.need }; };
  async function look(force) {
    if (DEMO) return { on: true, ...count(S.weekOf(), { days: 3, mins: 410, games: 2 }, demo), gift: GIFT, thanks: 4 }; if (!line.id()) return { on: false, out: true }; if (!P().on) return { on: false, gift: GIFT };
    const mine = stats(plays()); if (force || Date.now() - last > 4 * 6e4) { await line.rpc('week_put', { p_days: mine.days, p_mins: mine.mins, p_games: mine.games }); const monday = S.weekOf(), f = line.friends(); seen = (await rows('weeks', 'owner, week, days, mins, games')).filter((x) => x.owner !== line.id() && Math.abs(Date.parse(x.week) - Date.parse(monday)) < 2 * 864e5).map((x) => { const p = f.find((y) => y.id === x.owner); return p && { name: p.name, avatar: p.avatar, colour: p.colour, days: x.days, mins: x.mins, games: x.games }; }).filter(Boolean); last = Date.now(); }
    const r = count(S.weekOf(), mine, seen); if (r.done && !P().done[S.weekOf()]) { P().done[S.weekOf()] = Date.now(); savePrefs(); send('team-done', { text: r.text, coins: GIFT }); } return { on: true, ...r, gift: GIFT, done: r.done || !!P().done[S.weekOf()], thanks: thanks.length };
  }
  return {
    look, stats, async join(on) { if (!DEMO) { P().on = !!on; savePrefs(); if (!on) { await line.rpc('week_leave').catch(() => {}); seen = []; } } return look(true); },
    // For the coins and the season: when a week was finished, and when someone said that an answer helped.
    async helped() { if (DEMO || !line.id()) return; thanks = ((await line.rpc('my_thanks').catch(() => null)) || thanks).map((t) => Date.parse(typeof t === 'string' ? t : t.my_thanks)).filter((t) => t > 0); },
    stamps: () => [...Object.values((prefs.team || {}).done || {}).map((at) => ({ at, pts: 30, coins: GIFT })), ...thanks.map((at) => ({ at, pts: 15, coins: 10 }))],
  };
};
Object.assign(module.exports, { questOf, stats });
