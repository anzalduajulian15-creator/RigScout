const t = require('node:test'), a = require('node:assert');
const { matchGpu, matchCpu, findGpus } = require('../src/lib/match');
const A = require('../src/lib/analyze'), O = require('../src/lib/online'), D = require('../src/lib/demo');
const { summarize } = require('../src/lib/sensors');
const games = require('../src/data/games');
t('graphics card names from Windows', () => {
  for (const [n, v, k] of [['NVIDIA GeForce RTX 3060 Ti', 8, 'rtx 3060 ti'], ['NVIDIA GeForce RTX 3060', 12, 'rtx 3060'], ['NVIDIA GeForce RTX 5060 Ti', 16, 'rtx 5060 ti 16gb'], ['NVIDIA GeForce RTX 4070 Ti SUPER', 16, 'rtx 4070 ti super'], ['AMD Radeon RX 9060 XT', 16, 'rx 9060 xt 16gb'], ['AMD Radeon RX 6800', 16, 'rx 6800'], ['Intel(R) Arc(TM) B580 Graphics', 12, 'arc b580'], ['Intel(R) UHD Graphics 630', 1, 'uhd 630'], ['Intel(R) UHD Graphics', 1, 'uhd'], ['Intel(R) Iris(R) Xe Graphics', 1, 'iris xe'], ['AMD Radeon(TM) Graphics', 0.5, 'radeon graphics'], ['Radeon RX 580 Series', 8, 'rx 580'], ['AMD Radeon(TM) 780M', 1, 'radeon 780m'], ['AMD Radeon(TM) Vega 8 Graphics', 1, 'vega 8'], ['Radeon RX Vega 64', 8, 'rx vega 64']]) a.equal((matchGpu(n, v) || {}).key, k, n);
  a.equal(matchGpu('Matrox G200', 1), null);
  a.ok(matchGpu('NVIDIA GeForce RTX 4060 Laptop GPU', 8).fps[0] < 60);
});
t('processor names from Windows', () => {
  for (const [n, s, k] of [['AMD Ryzen 7 9800X3D 8-Core Processor', 97, 'AM5'], ['Intel(R) Core(TM) i7-14700K', 76.4, 'LGA1700'], ['13th Gen Intel(R) Core(TM) i7-13700KF', 75.8, 'LGA1700'], ['Intel(R) Core(TM) i5-8400 CPU @ 2.80GHz', 43, 'old'], ['Intel(R) Core(TM) i7-1165G7 @ 2.80GHz', 42, 'laptop'], ['AMD Ryzen 5 3600 6-Core Processor', 43, 'AM4'], ['Intel(R) Core(TM) Ultra 7 265K', 70.3, 'LGA1851'], ['Intel(R) Core(TM) i5-10400F CPU', 49, 'LGA1200'], ['Intel(R) Core(TM) Ultra 7 270K Plus', 77.5, 'LGA1851'], ['AMD Ryzen 5 5600X 6-Core Processor', 53, 'AM4'], ['AMD Ryzen 7 5800H with Radeon Graphics', 51, 'laptop'], ['Intel(R) Core(TM) i7-10750H CPU', 48, 'laptop'], ['AMD Ryzen AI 9 HX 370 w/ Radeon 890M', 60, 'laptop']]) { const c = matchCpu(n); a.ok(c, n); a.equal(c.score, s, n); a.equal(c.socket, k, n); }
  a.equal(matchCpu('Mystery Chip'), null);
});
t('every built-in game resolves', () => { for (const g of games) { for (const k of ['minGpu', 'recGpu']) a.ok(findGpus(g[k])[0], g.name + ' ' + g[k]); for (const k of ['minCpu', 'recCpu']) a.ok(matchCpu(g[k]), g.name + ' ' + g[k]); a.ok(findGpus(g.recGpu)[0].fps[0] >= findGpus(g.minGpu)[0].fps[0], g.name); } });
const s = A.describe(structuredClone(D.scan));
t('sample PC reads sensibly', () => {
  a.equal(s.nativeRes, '1440p'); a.equal(s.bootDisk.media, 'SSD'); a.equal(A.balance(s, '1440p').limiter, 'gpu');
  const h = A.health(s, null).issues.map((x) => x.title).join('|'); a.match(h, /2133 but is rated for 3200/); a.match(h, /60 Hz/); a.match(h, /getting full/);
  const u = A.upgrades(s, '1440p', 700); a.equal(u.groups[0].part, 'gpu'); a.ok(u.groups[0].items.every((i) => i.usd <= 700 && i.gain >= 20));
  a.equal(A.gameVerdict(games.find((g) => g.name === 'Stardew Valley'), s, '1440p').level, 'max');
  a.ok(['low', 'med'].includes(A.gameVerdict(games.find((g) => /Kingdom/.test(g.name)), s, '1440p').level));
});
t('empty or broken scans do not crash', () => {
  for (const x of [{}, { gpus: null, ram: null, cpu: null }, { gpus: { value: [{ name: 'NVIDIA GeForce GTX 1060 6GB', vramGB: 6 }], Count: 1 } }]) { const d = A.describe(x); A.health(d, null); A.balance(d, '1080p'); A.upgrades(d, '1080p', 500); games.forEach((g) => A.gameVerdict(g, d, '1080p')); }
  a.equal(A.describe({ gpus: { value: [{ name: 'NVIDIA GeForce GTX 1060 6GB' }], Count: 1 } }).gpu.match.key, 'gtx 1060');
});
t('old platform and laptop advice', () => {
  const o = A.describe({ ...structuredClone(D.scan), cpu: { name: 'Intel(R) Core(TM) i5-6500' }, gpus: [{ name: 'NVIDIA GeForce RTX 5080', vramGB: 16, width: 1920, height: 1080 }] });
  a.equal(A.balance(o, '1080p').limiter, 'cpu'); a.match(A.upgrades(o, '1080p', 0).groups[0].items[0].detail, /AM5/);
  const l = A.describe({ ...structuredClone(D.scan), system: { laptop: true } }); a.ok(A.upgrades(l, '1080p', 0).groups.every((g) => !['cpu', 'gpu'].includes(g.part)));
});
t('session verdicts', () => {
  const S = (o) => Array(40).fill({ ramLoad: 60, ...o });
  a.equal(A.judgeSession(S({ gpuLoad: 97, cpuLoad: 50 })).part, 'gpu'); a.equal(A.judgeSession(S({ gpuLoad: 55, cpuLoad: 60, cpuMaxCore: 97 })).part, 'cpu');
  a.match(A.judgeSession(S({ gpuLoad: 60, cpuLoad: 40, cpuMaxCore: 60 })).title, /Nothing/); a.match(A.judgeSession([]).title, /Not enough/);
});
t('sensor summary', () => {
  const r = summarize({ driver: true, hw: [{ type: 'Cpu', name: 'x', sensors: [{ t: 'Temperature', n: 'Core (Tctl/Tdie)', v: 61 }, { t: 'Load', n: 'CPU Total', v: 12 }] }, { type: 'GpuAmd', name: 'AMD Radeon(TM) Graphics', sensors: [{ t: 'Temperature', n: 'GPU Core', v: 44 }] }, { type: 'GpuNvidia', name: 'NVIDIA GeForce RTX 3060', sensors: [{ t: 'Temperature', n: 'GPU Core', v: 55 }] }, { type: 'Memory', name: 'Virtual Memory', sensors: [{ t: 'Load', n: 'Memory', v: 99 }] }, { type: 'Memory', name: 'Total Memory', sensors: [{ t: 'Load', n: 'Memory', v: 40 }] }, { type: 'Storage', name: 'd', sensors: { t: 'Temperature', n: 'Temperature', v: 33 } }] }, 'NVIDIA GeForce RTX 3060');
  a.equal(r.cpuTemp, 61); a.equal(r.gpuTemp, 55); a.equal(r.ramLoad, 40); a.equal(r.drives[0].temp, 33);
  a.equal(summarize({ hw: [{ type: 'Cpu', sensors: [{ t: 'Temperature', n: 'CPU Package', v: 0 }] }] }).cpuTemp, null);
});
t('Steam requirements', () => {
  const g = O.gameFromSteam(1, { name: 'X', pc_requirements: { minimum: '<ul><li><strong>Processor:</strong> Core i7-6700 or Ryzen 5 1600<br></li><li><strong>Memory:</strong> 12 GB RAM<br></li><li><strong>Graphics:</strong> GeForce GTX 1060 6GB or Radeon RX 580 8GB or Arc A380<br></li><li><strong>Storage:</strong> 70 GB available space</li></ul>', recommended: '<strong>Processor:</strong> Core i7-12700 or Ryzen 7 7800X3D<br><strong>Graphics:</strong> GeForce RTX 2060 SUPER or Radeon RX 5700 XT<br>' }, price_overview: { final_formatted: '$5', discount_percent: 50 } });
  a.equal(g.minGpu.key, 'gtx 1060'); a.equal(g.recGpu.key, 'rtx 2060 super'); a.equal(g.minRam, 12); a.equal(g.gb, 70); a.equal(g.minCpu.score, 38);
  O.gameFromSteam(1, { name: 'Y', pc_requirements: [] });
});
t('deals', () => {
  const f = O.parseFeed('<rss><item><title><![CDATA[Gigabyte RTX 5070 graphics card drops to $549, $100 off]]></title><link>https://x.com/a</link><pubDate>Tue, 29 Dec 2026 17:00:00 +0000</pubDate></item><item><title>Kitchen Shears $10</title><link>https://x.com/b</link></item><item><title>RTX 5070 laptop $999</title><link>https://x.com/c</link></item></rss>', 'T');
  a.equal(f.length, 2); a.equal(f[0].price, '$549'); a.equal(f[1].kind, 'Laptop');
  a.ok(O.samePart('PNY GeForce RTX 5070 OC 12GB', 'GeForce RTX 5070')); a.ok(!O.samePart('PNY GeForce RTX 5070 Ti', 'GeForce RTX 5070')); a.ok(!O.samePart('RTX 5070 gaming PC', 'GeForce RTX 5070')); a.ok(O.samePart('AMD Ryzen 7 9800X3D 8-core', 'Ryzen 7 9800X3D')); a.ok(O.samePart('XFX Radeon RX 9060 XT 16GB', 'Radeon RX 9060 XT 16GB'));
});
const P = require('../src/lib/plan'), R = require('../src/lib/report');
t('planner', () => {
  for (const n of P.CPU_NAMES) a.ok(matchCpu(n), n);
  const r = P.plan(s, { gpu: 'rtx 5070', cpu: 'Ryzen 5 9600X', res: '1440p' }, games); a.ok(r.fps.every((f) => f.next > f.now)); a.match(r.notes[0], /motherboard/); a.ok(r.better.length && !r.worse.length);
  a.ok(P.plan(s, { gpu: 'gtx 1060', res: '1440p' }, games).worse.length); a.equal(P.plan(s, { cpu: 'Ryzen 7 5800X3D' }, games).notes.length, 0);
  P.plan(A.describe({}), { gpu: 'rtx 5070' }, games);
});
t('report escapes names', () => { const x = A.describe({ ...structuredClone(D.scan), cpu: { name: '<img src=x>' } }); const h = R.html(x, { res: '1080p', balance: A.balance(x, '1080p'), health: A.health(x) }); a.ok(!h.includes('<img')); a.match(R.csv([[0, 50, null, 1, 2]]), /1970.*,50,,1,2/); });
t('sale prices, not savings', () => {
  for (const [x, p] of [["MSI's RTX 5070 gaming laptop gets massive $900 price cut at Best Buy", null], ['Save $400 on an RTX 5060 Ti 16GB prebuilt gaming PC', null], ['monitor is a ridiculous 38% ($420) off', null], ['4TB PCIe 4.0 SSD is now less than $0.12 cents per GB – at almost $100 off', null], ['Ryzen 7 5800X3D budget gaming combo shaves $65 off — just $643 buys your way in', '$643'], ['ASUS RTX 5070 $549.99 + Free Shipping', '$549.99'], ['RTX 5080 drops to $1,199, was $1,449', '$1,199'], ['monitor is an incredible $400 off, now only $599', '$599']]) a.equal(O.salePrice(x), p, x);
});
