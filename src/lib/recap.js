// The last 30 days of play, boiled down to what is fun to share. Made only from sessions saved on this PC.
const TYPE = [['Marathon runner', (s) => s.longest >= 240], ['Night owl', (s) => s.night >= .4], ['Weekend warrior', (s) => s.weekend >= .6 && s.count >= 3], ['One-game hero', (s) => s.games.length && s.games[0].share >= .8 && s.count >= 4], ['Explorer', (s) => s.games.length >= 6], ['Daily player', (s) => s.days >= 18], ['Early bird', (s) => s.morning >= .4], ['Quick fix', (s) => s.count >= 5 && s.mins / s.count < 35], ['Player one', () => true]];
function recap(plays, nameOf, now = Date.now()) {
  const l = plays.filter((p) => p && p.mins > 0 && now - p.at < 30 * 864e5 && p.at <= now); if (!l.length) return null;
  const sum = (f) => l.reduce((n, p) => n + f(p), 0), mins = sum((p) => p.mins), by = new Map(); for (const p of l) { const g = by.get(p.id) || { id: p.id, name: nameOf(p.id) || 'A game', mins: 0, plays: 0, fps: [] }; g.mins += p.mins; g.plays++; if (p.fps) g.fps.push(p.fps); by.set(p.id, g); }
  const share = (f) => sum((p) => (f(new Date(p.at)) ? p.mins : 0)) / mins, top = (k) => { const x = l.filter((p) => p[k] > 0).sort((a, b) => b[k] - a[k])[0]; return x ? { value: x[k], name: nameOf(x.id) || 'A game' } : null; };
  const s = { mins, count: l.length, days: new Set(l.map((p) => new Date(p.at).toDateString())).size, longest: Math.max(...l.map((p) => p.mins)), night: share((d) => d.getHours() >= 21 || d.getHours() < 4), morning: share((d) => d.getHours() >= 5 && d.getHours() < 11), weekend: share((d) => [0, 6].includes(d.getDay())), fps: top('fps'), hot: top('gpuTemp'), games: [...by.values()].sort((a, b) => b.mins - a.mins).map((g) => ({ id: g.id, name: g.name, mins: g.mins, share: g.mins / mins, fps: g.fps.length ? Math.round(g.fps.reduce((a, b) => a + b, 0) / g.fps.length) : null })) };
  s.type = TYPE.find(([, f]) => f(s))[0]; return s;
}
module.exports = { recap };
