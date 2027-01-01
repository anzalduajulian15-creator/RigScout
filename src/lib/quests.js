// Twelve trophies with names of their own for each of the well-known games in data/quests.js. They pay coins for the prize shop.
const G = require('./gameset'), RAW = require('../data/quests');
// id, tier, coins, what is counted, how much, text
const STEPS = [['q1', 'bronze', 10, 'hours', .5, 'Play for half an hour'], ['q2', 'bronze', 15, 'hours', 2, 'Play for 2 hours'], ['q3', 'bronze', 20, 'days', 2, 'Play it on 2 different days'], ['q4', 'bronze', 25, 'longest', 1, 'Play it for an hour in one sitting'], ['q5', 'bronze', 30, 'hours', 7, 'Play for 7 hours'], ['q6', 'silver', 45, 'longest', 2, 'Play it for 2 hours in one sitting'],
  ['q7', 'silver', 60, 'days', 7, 'Play it on 7 different days'], ['q8', 'silver', 60, 'late', 1, 'Play it after midnight'], ['q9', 'silver', 75, 'hours', 30, 'Play for 30 hours'], ['q10', 'gold', 120, 'hours', 75, 'Play for 75 hours'], ['q11', 'gold', 160, 'days', 40, 'Play it on 40 different days'], ['q12', 'platinum', 400, 'hours', 200, 'Play for 200 hours']].map(([id, tier, coins, stat, need, text], i) => ({ id, i, tier, coins, stat, need, text }));
const LIST = RAW.split('\n').map((l) => { const [title, other, names] = l.split('|').length === 3 ? l.split('|') : [l.split('|')[0], l.split('|').slice(1, -1).join(','), l.split('|').pop()]; return { title, slug: G.slug(title), names: names.split(','), also: other.split(',').map((x) => x.trim()).filter(Boolean) }; });
const BY = new Map(); for (const g of LIST) for (const n of [g.title, ...g.also]) if (!BY.has(G.slug(n))) BY.set(G.slug(n), g);
// Editions of a game count as the game.
const find = (name) => { const s = G.slug(String(name || '').replace(/\b(game of the year|goty|definitive|deluxe|ultimate|gold|complete|premium|standard|digital|launch|anniversary|director'?s cut|enhanced|legacy|remastered)\b( edition)?/gi, ' ').replace(/[-:]\s*$/, '')); return BY.get(G.slug(name)) || BY.get(s) || null; };
const reached = (f) => STEPS.filter((s) => (f[s.stat] || 0) >= s.need).map((s) => s.id);
const view = (g, f, got) => STEPS.map((s) => ({ id: s.id, tier: s.tier, coins: s.coins, name: g.names[s.i], text: s.text, need: s.need, have: Math.min(s.need, Math.round(((f && f[s.stat]) || 0) * 10) / 10), at: (got && got[s.id]) || null }));
module.exports = { STEPS, LIST, find, reached, view, STEP: new Map(STEPS.map((s) => [s.id, s])) };
