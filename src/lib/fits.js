// Every part that fits this PC, and every sensible way to combine them. It works from the scan and the lists that ship with RigWingman.
const M = require('../data/market'), { GPUS } = require('../data/gpus'), { matchCpu, systemFps, RES } = require('./match'), { wattsFor } = require('./parts');
const BRAND = (n) => (/Ryzen|Radeon/.test(n) ? 'AMD' : /GeForce/.test(n) ? 'NVIDIA' : /Core|Arc/.test(n) ? 'Intel' : null), KIND = { AM5: ['DDR5'], LGA1851: ['DDR5'], AM4: ['DDR4'], LGA1200: ['DDR4'], LGA1700: ['DDR4', 'DDR5'] };
const pct = (a, b) => Math.round((a / b - 1) * 100), BRANDS = { AM4: 'AMD Ryzen', AM5: 'AMD Ryzen', LGA1700: 'Intel Core', LGA1851: 'Intel Core Ultra', LGA1200: 'Intel Core' };
const SORT = { cheap: (a, b) => (a.usd ?? 1e9) - (b.usd ?? 1e9) || b.gain - a.gain, dear: (a, b) => (b.usd ?? -1) - (a.usd ?? -1) || b.gain - a.gain, fast: (a, b) => b.gain - a.gain || (a.usd ?? 1e9) - (b.usd ?? 1e9), value: (a, b) => (b.value ?? -1) - (a.value ?? -1) };
const worth = (x) => ({ ...x, value: x.usd && x.gain > 0 ? Math.round(x.gain / x.usd * 1e4) / 100 : null });
// The scan in short. Also made from two menus on the website, where there is no scan.
function facts(s) {
  const c = s.cpu && s.cpu.match, g = s.gpu && s.gpu.match, sticks = (s.ram && s.ram.sticks) || [], sock = c && c.socket && KIND[c.socket] ? c.socket : null;
  return { laptop: !!(s.system && s.system.laptop), cpu: c || null, gpu: g || null, cpuName: s.cpu && s.cpu.name, gpuName: s.gpu && s.gpu.name, sock, kind: (s.ram && s.ram.kind) || (sock && KIND[sock].length === 1 ? KIND[sock][0] : null), ram: (s.ram && s.ram.totalGB) || 0, soldered: sticks.some((x) => [27, 28, 29, 30, 35].includes(+x.type)), board: s.board ? [s.board.maker, s.board.model].filter(Boolean).join(' ') : '', hdd: !!(s.bootDisk && /hdd/i.test(s.bootDisk.media)) };
}
function every(s, res = '1080p', own = {}) {
  const f = facts(s), now = f.cpu && f.gpu ? systemFps(f.gpu, f.cpu, res) : null, out = { laptop: f.laptop, sock: f.sock, res, when: M.WHEN, now: now ? Math.round(now) : null, groups: [] }, have = +own.psu || 0;
  const add = (id, name, rule, items, more = {}) => out.groups.push({ id, name, rule, items: items.map(worth), ...more });
  if (!f.laptop) {
    const same = f.gpu && f.gpu.key, base = f.cpu ? now : f.gpu && f.gpu.fps[RES[res]];
    add('gpu', 'Graphics card', 'Any brand works with any motherboard and processor made since about 2012. Check the length of your case and the plugs on your power supply.', M.GPU.filter((x) => GPUS[x.key] && x.key !== same).map((x) => { const fps = f.cpu ? systemFps(GPUS[x.key], f.cpu, res) : GPUS[x.key].fps[RES[res]], raw = GPUS[x.key].fps[RES[res]]; return { name: x.name, brand: BRAND(x.name), usd: x.usd, gain: base ? pct(fps, base) : 0, fps: Math.round(fps), psu: x.psu, short: have > 0 && have < x.psu, held: f.cpu && fps < raw * .85, gb: GPUS[x.key].vram }; }));
    if (f.sock) add('cpu', 'Processor', `Your motherboard has socket ${f.sock}, so only ${BRANDS[f.sock]} chips for ${f.sock} fit.${f.board ? ` Look up \u201c${f.board} CPU support\u201d and update the BIOS before you swap.` : ''}`, M.CPU.filter((x) => x.socket === f.sock && matchCpu(x.name) && x.name !== (f.cpuName || '').replace(/^(AMD|Intel) /, '')).map((x) => { const m = matchCpu(x.name); return { name: x.name, brand: BRAND(x.name), usd: x.usd, gain: f.gpu && now ? pct(systemFps(f.gpu, m, res), now) : f.cpu ? pct(m.score, f.cpu.score) : 0, power: f.cpu ? pct(m.score, f.cpu.score) : null }; }), { brand: f.sock.startsWith('AM') ? 'AMD' : 'Intel' });
    else out.groups.push({ id: 'cpu', name: 'Processor', rule: f.cpu ? 'No new processor is made for this motherboard. Going faster means a new motherboard, processor and DDR5 memory together.' : 'Choose your processor to see what fits.', items: [] });
    const other = ['AM5', 'LGA1851', 'LGA1700'].filter((k) => k !== f.sock); if (f.cpu) add('platform', 'New motherboard, processor and memory', 'These need a new motherboard, and DDR5 memory if yours is older. The price is for the processor alone.', M.CPU.filter((x) => other.includes(x.socket) && matchCpu(x.name) && matchCpu(x.name).score > f.cpu.score * 1.1).map((x) => { const m = matchCpu(x.name); return { name: x.name, brand: BRAND(x.name), usd: x.usd, socket: x.socket, gain: f.gpu && now ? pct(systemFps(f.gpu, m, res), now) : pct(m.score, f.cpu.score), power: pct(m.score, f.cpu.score) }; }));
  }
  if (!f.soldered) { const kinds = f.kind ? [f.kind] : ['DDR5', 'DDR4'], lap = f.laptop ? ' SO-DIMM laptop' : ''; add('ram', 'Memory', `${f.kind ? `Only ${f.kind} fits. ` : ''}Buy one kit of two sticks instead of mixing.${f.laptop ? ' Laptops take the short kind, called SO-DIMM.' : ''} Prices are at record highs, so buy only what you need.`, kinds.filter((k) => M.RAM[k]).flatMap((k) => M.RAM[k].filter(([gb]) => gb > f.ram).map(([gb, usd]) => ({ name: `${gb}GB (2x${gb / 2}GB) ${k}${lap} memory kit`, usd: f.laptop ? null : usd, gain: 0, note: gb === 16 ? 'The least for new games.' : gb === 32 ? 'Room for games, streaming and a browser.' : 'For heavy editing. Games do not need it.' })))); }
  add('disk', 'Storage', 'NVMe needs an M.2 slot on the motherboard. A 2.5-inch SATA drive fits almost any PC.', M.SSD.map(([name, , usd, slot]) => ({ name, usd, gain: 0, note: f.hdd ? 'Moving Windows off your hard drive is the change you will feel most.' : slot === 'm2' ? 'Needs a free M.2 slot, size 2280.' : 'Needs a free SATA cable and power plug.' })));
  if (!f.laptop) { const need = wattsFor(f.gpu); add('psu', 'Power supply', `Your parts need about ${need} W. Use only the cables that come with the new one, and never open a power supply.`, [550, 650, 750, 850, 1000, 1200].filter((w) => w >= need && w > have).map((w) => ({ name: `${w}W 80 Plus Gold power supply`, usd: null, gain: 0, note: (() => { const top = M.GPU.filter((x) => x.usd && x.psu <= w && GPUS[x.key]).sort((a, b) => GPUS[b.key].fps[0] - GPUS[a.key].fps[0])[0]; return top ? `Enough for cards up to the ${top.name}.` : ''; })() }))); }
  return out;
}
// Graphics card, processor and memory together. Every pairing that fits is tried; the ones that waste money are left out.
function combos(s, res = '1080p', budget = 0, sort = 'value', own = {}) {
  const f = facts(s); if (f.laptop || !f.cpu || !f.gpu) return { list: [], tried: 0, now: null }; const now = systemFps(f.gpu, f.cpu, res), have = +own.psu || 0, out = []; let tried = 0;
  const cpus = [null, ...M.CPU.filter((x) => f.sock && x.socket === f.sock && x.usd && matchCpu(x.name).score > f.cpu.score * 1.04)], gpus = [null, ...M.GPU.filter((x) => x.usd && GPUS[x.key] && GPUS[x.key].fps[RES[res]] > f.gpu.fps[RES[res]] * 1.05)], rams = [null, ...(f.kind && M.RAM[f.kind] && !f.soldered ? M.RAM[f.kind].filter(([gb, usd]) => usd && gb > f.ram && gb <= 32) : [])];
  for (const c of cpus) for (const g of gpus) for (const r of rams) {
    if (!c && !g) continue; tried++; if (r && f.ram >= 16) continue; if (!r && f.ram && f.ram < 16 && (c || g)) { /* still shown, memory is offered beside it */ }
    const cm = c ? matchCpu(c.name) : f.cpu, gm = g ? GPUS[g.key] : f.gpu, fps = systemFps(gm, cm, res), usd = (c ? c.usd : 0) + (g ? g.usd : 0) + (r ? r[1] : 0), gain = pct(fps, now); if (gain < 5 || (budget > 0 && usd > budget)) continue;
    const psu = wattsFor(gm); out.push({ parts: [g && { kind: 'gpu', key: g.key, name: g.name, usd: g.usd }, c && { kind: 'cpu', name: c.name, usd: c.usd }, r && { kind: 'ram', name: `${r[0]}GB ${f.kind} memory kit`, usd: r[1] }].filter(Boolean), usd, gain, fps: Math.round(fps), psu, short: have > 0 && have < psu });
  }
  // Leave out a set when another gives the same or more for the same or less.
  const best = out.filter((a) => !out.some((b) => b !== a && b.usd <= a.usd && b.gain >= a.gain && (b.usd < a.usd || b.gain > a.gain))).map(worth); return { list: best.sort(SORT[sort] || SORT.value), all: out.map(worth).sort(SORT[sort] || SORT.value).slice(0, 200), tried, now: Math.round(now) };
}
// A whole new PC for a sum of money: the fastest card and processor left over after everything else is paid. Board, case and the like are round figures.
const REST = { AM5: { board: 130, kind: 'DDR5' }, AM4: { board: 85, kind: 'DDR4' }, LGA1851: { board: 150, kind: 'DDR5' } }, WATT = { 550: 65, 600: 75, 650: 85, 750: 100, 850: 125, 1000: 170 };
function whole(budget, res = '1080p') {
  let best = null; const ssd = M.SSD[0];
  for (const c of M.CPU) { const base = REST[c.socket], cm = c.usd && base && matchCpu(c.name); if (!cm) continue;
    for (const [gb, usd] of M.RAM[base.kind]) { if (!usd || gb > 32) continue;
      for (const g of M.GPU) { if (!g.usd || !GPUS[g.key]) continue; const w = [550, 600, 650, 750, 850, 1000].find((x) => x >= g.psu) || 1000, other = base.board + 75 + 30 + WATT[w], sum = c.usd + usd + g.usd + ssd[2] + other; if (sum > budget) continue;
        const fps = systemFps(GPUS[g.key], cm, res), rank = fps * (gb >= 32 && budget >= 1500 ? 1.08 : 1) * (c.socket === 'AM5' ? 1.1 : 1) * (res !== '1080p' && GPUS[g.key].vram <= 8 ? .9 : 1); if (!best || rank > best.rank) best = { rank, fps: Math.round(fps), usd: sum, res, psu: w, parts: [[c.name, c.usd], [g.name, g.usd], [`${gb} GB ${base.kind} in two sticks`, usd], [ssd[0], ssd[2]], [`${c.socket} motherboard, case, cooler and ${w} W power supply`, other]] }; } } }
  return best;
}
module.exports = { whole, every, combos, SORT, facts, BRAND };
