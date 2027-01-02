// A season lasts three months. Playing, trophies, goals and looking after your PC move you along it.
// Nothing can be bought, nothing is random, and nothing runs out: a season you did not finish stays open, and you can finish it later.
const DAY = 864e5, CAP = 60, NAMES = [['frost', 'Frostlight', 'sc-aurorahall'], ['bloom', 'In Bloom', 'sc-bloomgate'], ['tide', 'High Tide', 'sc-tidecity'], ['ember', 'Emberfall', 'sc-emberforge']];
// Fifteen steps. Three of them let you pick something from the prize shop, and the last one is the season's own background.
const STEPS = Array.from({ length: 15 }, (_, i) => ({ n: i + 1, need: 60 * (i + 1) + 12 * i * i, gift: i === 14 ? { kind: 'scene' } : i === 7 ? { kind: 'frame' } : i % 5 === 4 || i === 12 ? { kind: 'pick', upTo: i === 4 ? 300 : i === 9 ? 450 : 600 } : { kind: 'coins', coins: 25 + 10 * Math.floor(i / 2) } }));
const at = (y, q) => { const [art, name, scene] = NAMES[q]; return { id: `${y}-${q + 1}`, art, name, scene, from: +new Date(y, q * 3, 1), to: +new Date(y, q * 3 + 3, 1) }; }, FIRST = at(2027, 0).from;
const seasonOf = (t = Date.now()) => { const d = new Date(t); return at(d.getFullYear(), Math.floor(d.getMonth() / 3)); }, byId = (id) => { const m = /^(20\d\d)-([1-4])$/.exec(id); return m ? at(+m[1], m[2] - 1) : null; };
// What was earned and when. A day counts for at most 60 points, so a big library on the first day does not skip the whole season.
function points(stamps, now = Date.now()) { const day = new Map(); for (const { at: t, pts } of stamps) { if (!(t >= FIRST) || t > now + DAY || !(pts > 0)) continue; const k = new Date(t).toDateString(); day.set(k, Math.min(CAP, (day.get(k) || 0) + pts)); } return day; }
// Points fill the season they were earned in. What is left over after it is finished fills older ones that are still open, newest first.
function fill(stamps, now = Date.now()) {
  const top = STEPS.at(-1).need, sum = new Map(), cur = seasonOf(now); for (const [k, v] of points(stamps, now)) { const id = seasonOf(+new Date(k)).id; sum.set(id, (sum.get(id) || 0) + v); } if (!sum.has(cur.id)) sum.set(cur.id, 0);
  const ids = [...sum.keys()].sort().reverse(); let spare = 0; for (const id of ids) { const v = sum.get(id); if (v > top) { spare += v - top; sum.set(id, top); } } for (const id of ids) { const add = Math.min(spare, top - sum.get(id)); sum.set(id, sum.get(id) + add); spare -= add; }
  return ids.map((id) => { const s = byId(id), got = sum.get(id); return { ...s, got, top, step: STEPS.filter((x) => got >= x.need).length, now: id === cur.id, daysLeft: id === cur.id ? Math.max(0, Math.ceil((s.to - now) / DAY)) : 0 }; });
}
// Looking after the PC, once a week each. Every one is something this app can see for itself.
const CARE = [['saves', 'Your game saves are backed up', 12], ['cool', 'Nothing ran too hot', 12], ['room', 'Every drive has room', 8], ['clean', 'No threats found', 12], ['fresh', 'Windows is up to date', 12]];
const weekOf = (t = Date.now()) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
module.exports = { STEPS, CARE, CAP, NAMES, FIRST, seasonOf, byId, points, fill, weekOf };
