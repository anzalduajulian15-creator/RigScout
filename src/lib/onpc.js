// What a person's own profile page may show about the games on their PC: names, hours, and what Steam is downloading. Never a folder, an account or a file.
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), whole = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
// Steam writes the state of each game down as a sum of flags. Only these are about a download.
const WANTS = 2, PAUSED = 512, RUNS = 256 | 1024 | 1048576, PUTS = 262144 | 524288 | 2097152 | 4194304;
function download(m) {
  const need = whole(m.need), have = Math.min(whole(m.have), need), f = whole(m.flags); if (!need || !(f & (WANTS | PAUSED | RUNS | PUTS))) return null; const all = have >= need; if (all && !(f & (PUTS | RUNS))) return null;
  return { n: clean(m.name, 50), pct: Math.min(100, Math.floor(have / need * 100)), gb: Math.round((need - have) / 107374182.4) / 10, s: all ? 'puts' : f & PAUSED ? 'paused' : f & RUNS ? 'runs' : 'waits' };
}
// The newest first, and never more than fits on a phone.
function card({ games = [], steam = [], extra = [], now = Date.now() }) {
  const order = { runs: 0, puts: 1, paused: 2, waits: 3 }, down = [...extra, ...steam.map(download)].filter((d) => d && d.n).sort((a, b) => order[a.s] - order[b.s] || b.pct - a.pct), list = games.filter((g) => g && clean(g.name, 50)).sort((a, b) => (b.last || 0) - (a.last || 0) || (b.mins || 0) - (a.mins || 0));
  const fresh = steam.filter((m) => whole(m.at) && now - m.at * 1000 < 14 * 864e5 && now >= m.at * 1000 - 864e5 && !download(m)).sort((a, b) => b.at - a.at).slice(0, 4).map((m) => ({ n: clean(m.name, 50), at: new Date(m.at * 1000).toISOString().slice(0, 10) }));
  return { count: games.length, games: list.slice(0, 30).map((g) => ({ n: clean(g.name, 50), s: clean(g.store, 12), ...(g.mins >= 6 ? { h: Math.round(g.mins / 6) / 10 } : {}) })), down: down.slice(0, 6), fresh };
}
// The server takes so much and no more, so the longest list gives way first.
function fit(info, max = 5200) { const o = { ...info, lib: info.lib && { ...info.lib, games: [...info.lib.games] } }; while (o.lib && Buffer.byteLength(JSON.stringify(o)) > max && o.lib.games.length) o.lib.games.pop(); if (Buffer.byteLength(JSON.stringify(o)) > max) delete o.lib; return o; }
module.exports = { download, card, fit };
