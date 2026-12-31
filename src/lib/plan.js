const { GPUS } = require('../data/gpus'), { matchCpu, systemFps } = require('./match'), A = require('./analyze');
const CPU_NAMES = `Ryzen 7 9850X3D|Ryzen 7 9800X3D|Ryzen 9 9950X3D|Ryzen 9 9900X3D|Ryzen 9 9950X|Ryzen 9 9900X|Ryzen 7 9700X|Ryzen 5 9600X|Ryzen 9 7950X3D|Ryzen 9 7900X3D|Ryzen 7 7800X3D|Ryzen 5 7600X3D|Ryzen 9 7950X|Ryzen 9 7900X|Ryzen 7 7700X|Ryzen 5 7600X|Ryzen 5 7500F|Ryzen 7 5800X3D|Ryzen 7 5700X3D|Ryzen 9 5900X|Ryzen 7 5800X|Ryzen 7 5700X|Ryzen 5 5600X|Ryzen 5 5600|Ryzen 5 5500|Ryzen 9 3900X|Ryzen 7 3700X|Ryzen 5 3600|Ryzen 7 2700X|Ryzen 5 2600|Ryzen 5 1600|Core Ultra 9 285K|Core Ultra 7 270K Plus|Core Ultra 7 265K|Core Ultra 5 250K Plus|Core Ultra 5 245K|Core Ultra 5 225|Core i9-14900K|Core i7-14700K|Core i5-14600K|Core i5-14400|Core i3-14100|Core i9-13900K|Core i7-13700K|Core i5-13600K|Core i5-13400|Core i9-12900K|Core i7-12700K|Core i5-12600K|Core i5-12400|Core i3-12100|Core i9-11900K|Core i7-11700K|Core i5-11400|Core i9-10900K|Core i7-10700K|Core i5-10400|Core i9-9900K|Core i7-9700K|Core i5-9600K|Core i5-9400|Core i7-8700K|Core i5-8400|Core i7-7700K|Core i5-7500|Core i7-6700K|Core i5-6500|Core i7-4770|Core i5-4460`.split('|');
const pretty = (k) => k.replace(/\b(rtx|gtx|gt|rx|hd|uhd|xt|xtx|gre|r7|r9|vii|xp)\b/g, (s) => s.toUpperCase()).replace(/\b(\d+)gb\b/, '$1GB').replace(/\b(ti|super|arc|iris|vega|radeon|graphics|titan|xe)\b/g, (s) => s[0].toUpperCase() + s.slice(1)).replace(/\b[ab]\d{3}\b/, (s) => s.toUpperCase());
const gpuList = () => Object.values(GPUS).sort((a, b) => b.fps[0] - a.fps[0]).map((g) => ({ id: g.key, name: pretty(g.key) }));
function withParts(rig, want) {
  const r = structuredClone(rig);
  if (want.gpu && Object.hasOwn(GPUS, want.gpu)) r.gpu = { ...(r.gpu || {}), name: pretty(want.gpu), vramGB: GPUS[want.gpu].vram, match: { ...GPUS[want.gpu] } };
  if (want.cpu && matchCpu(want.cpu)) r.cpu = { ...r.cpu, name: want.cpu, match: matchCpu(want.cpu) };
  if (+want.ram > 0) r.ram = { ...r.ram, totalGB: +want.ram };
  return r;
}
function plan(rig, want, games) {
  const next = withParts(rig, want), ok = (r) => r.gpu && r.gpu.match && r.cpu.match, notes = [];
  const est = (r, res) => (ok(r) ? Math.round(systemFps(r.gpu.match, r.cpu.match, res)) : null);
  const fps = ['1080p', '1440p', '4K'].map((res) => ({ res, now: est(rig, res), next: est(next, res) }));
  const a = rig.cpu.match, b = next.cpu.match;
  if (rig.system.laptop && (want.cpu || want.gpu)) notes.push('This is a laptop, so its processor and graphics card cannot be swapped. Treat this as a comparison with a different PC.');
  else if (want.cpu && a && b && a.socket !== b.socket) notes.push(`${want.cpu} does not fit your motherboard. Plan for a new motherboard too${['AM5', 'LGA1851'].includes(b.socket) ? ', and DDR5 memory if yours is older' : ''}.`);
  const res = want.res || rig.nativeRes, rank = { unknown: -1, no: 0, low: 1, med: 2, high: 3, max: 4 };
  const changes = games.map((g) => ({ name: g.name, from: A.gameVerdict(g, rig, res), to: A.gameVerdict(g, next, res) })).filter((c) => rank[c.from.level] >= 0 && rank[c.to.level] !== rank[c.from.level]);
  return { fps, notes, balance: A.balance(next, res), better: changes.filter((c) => rank[c.to.level] > rank[c.from.level]), worse: changes.filter((c) => rank[c.to.level] < rank[c.from.level]) };
}
module.exports = { CPU_NAMES, gpuList, withParts, plan, pretty };
