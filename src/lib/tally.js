// A running total for every game, kept for good. The list of sessions is capped, so long-term achievements cannot rely on it.
const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function add(all, key, name, at, mins) {
  if (!(mins > 0)) return all; for (const [k, n] of [[key, name], ['*', '']]) { const x = all[k] || { name: n, mins: 0, days: 0, plays: 0, longest: 0, last: '' }, d = day(at); if (n) x.name = n; x.mins += mins; x.plays++; if (x.last !== d) { x.days++; x.last = d; } x.longest = Math.max(x.longest, mins); all[k] = x; } return all;
}
// The first time, start from the sessions already saved. They are newest first.
const from = (plays, nameOf) => [...plays].reverse().reduce((all, p) => add(all, p.id, nameOf(p.id) || '', p.at, p.mins), {});
module.exports = { add, from, day };
