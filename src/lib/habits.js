// What your sessions say about each game: how often you start it, weekends, mornings, days in a row, and how smooth it ran.
const DAY = 864e5, dayNo = (t) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
// Sessions in any order. A game left running for a minute does not count.
function habits(plays) {
  const by = new Map(); for (const p of plays || []) if (p && p.id && p.at > 0 && p.mins >= 5) (by.get(p.id) || by.set(p.id, []).get(p.id)).push(p);
  return Object.fromEntries([...by].map(([id, l]) => {
    l.sort((a, b) => a.at - b.at); const days = [...new Set(l.map((p) => dayNo(p.at)))]; let run = 1, streak = 1, back = 0;
    for (let i = 1; i < days.length; i++) { const gap = days[i] - days[i - 1]; run = gap === 1 ? run + 1 : 1; streak = Math.max(streak, run); if (gap >= 30) back++; }
    return [id, { plays: l.length, weekend: days.filter((d) => [0, 6].includes(new Date(d * DAY).getUTCDay())).length, early: l.filter((p) => { const h = new Date(p.at).getHours(); return h >= 5 && h < 8; }).length, late: l.filter((p) => p.mins >= 10 && new Date(p.at + p.mins * 6e4).getHours() < 5).length, streak, back, fps: Math.max(0, ...l.filter((p) => p.mins >= 10 && p.fps > 0).map((p) => p.fps)) }];
  }));
}
// The list of sessions is capped, so the best numbers so far are kept next to the totals.
const keep = (old, now) => { const o = { ...(old || {}) }; for (const [k, v] of Object.entries(now || {})) o[k] = Math.max(+o[k] || 0, v); return o; };
module.exports = { habits, keep, dayNo };
