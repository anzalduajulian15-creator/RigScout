// Adds up what RigWingman itself uses, in words a person understands.
const KINDS = { app: 'The window and everything you see', temps: 'Reading temperatures', games: 'Noticing when a game starts', fps: 'Reading your frame rate', fans: 'Running your fans', vpn: 'Watching your VPN', brain: 'Wingman\u2019s full brain', helper: 'A short task' };
const num = (v, top) => (Number.isFinite(+v) ? Math.min(top, Math.max(0, +v)) : 0);
function sum(raw) {
  const by = new Map(); for (const r of [].concat((raw && raw.rows) || []).slice(0, 200)) { const k = r && Object.hasOwn(KINDS, r.kind) ? r.kind : 'app', x = by.get(k) || { kind: k, name: KINDS[k], mb: 0, cpu: 0 }; x.mb += num(r.mb, 1e6); x.cpu += num(r.cpu, 100); by.set(k, x); }
  const list = [...by.values()].map((x) => ({ ...x, mb: Math.round(x.mb), cpu: Math.round(x.cpu * 10) / 10 })).sort((a, b) => b.mb - a.mb), mb = list.reduce((n, x) => n + x.mb, 0), total = num(raw && raw.totalGB, 1e5);
  return { mb, cpu: Math.round(list.reduce((n, x) => n + x.cpu, 0) * 10) / 10, share: total ? Math.round(mb / 1024 / total * 1000) / 10 : null, list };
}
module.exports = { sum, KINDS };
