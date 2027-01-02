// Made by docs/build.js from RigWingman's own code. Do not edit by hand.
(() => { 'use strict';
const defs = {}, done = {}, need = (n) => { n = n.split('/').pop(); if (!done[n]) { done[n] = { exports: {} }; defs[n](done[n], need); } return done[n].exports; };
defs["gpus"] = (module, require) => {
// fps = [1080p, 1440p, 4K] average at ultra settings.
// Rows without est come from the Tom's Hardware 2026 GPU hierarchy (two evident outliers there, RX 7600 XT and RX 6600, are smoothed).
// Rows in the `older` table are approximate positions on the same scale.
const tested = `
rtx 5090|203.8|167.3|110.8|32
rtx 4090|183.6|143.4|89.1|24
rtx 5080|166.9|128.3|77.4|16
rx 7900 xtx|161.5|122.3|70.6|24
rtx 4080 super|158.9|118.6|69.4|16
rtx 4080|157.3|117.5|67.5|16
rtx 5070 ti|155.4|116.8|68.6|16
rx 9070 xt|156.6|116.5|65.8|16
rx 7900 xt|145.4|108|59.8|20
rtx 4070 ti super|141.2|104|58.5|16
rx 9070|140.9|104|57.7|16
rtx 3090 ti|131.7|99.9|59.3|24
rtx 4070 ti|135.1|97.9|53.9|12
rtx 5070|132.6|96.4|54.3|12
rtx 3090|122.9|91.5|53.1|24
rtx 4070 super|126.7|91.2|49.2|12
rx 6950 xt|123.3|89.5|48.3|16
rtx 3080 ti|119.6|89.1|51|12
rx 9070 gre|120.6|86.6|46.3|12
rx 7800 xt|118.4|84.7|45.1|16
rx 6900 xt|117.1|83.9|44.9|16
rtx 3080|111.6|82|43.9|10
rx 6800 xt|111.8|79.6|42.2|16
rtx 4070|111.5|77.8|41.3|12
rtx 5060 ti 16gb|105.2|73.4|40.2|16
rtx 5060 ti|100.4|68.6|28.1|8
rx 7700 xt|102.9|72.7|38|12
rx 9060 xt 16gb|98.3|67.3|35.2|16
rx 9060 xt|93.2|62.5|29.7|8
rtx 3070 ti|94.6|66.9|26|8
rtx 4060 ti 16gb|89.3|60.5|31.3|16
rtx 4060 ti|88|58.9|23.9|8
rtx 3070|87.2|58.2|26.2|8
rtx 5060|88.5|59.8|21.8|8
rx 7600 xt|74|50.2|25.5|16
rx 6750 xt|83.2|57.6|29.6|12
rx 6700 xt|79.2|54.3|28|12
rtx 3060 ti|74.2|51|19.4|8
arc b580|71.5|50.7|27.6|12
rtx 4060|71.5|47.6|17.4|8
rx 7600|69.9|45.4|18.4|8
rtx 5050|69.3|45.2|17|8
rx 6650 xt|64.3|41|19|8
arc b570|63.5|44.3|19.6|10
rx 6600 xt|62.7|40.7|17.3|8
rtx 3060|61.5|41.9|22.2|12
rx 6600|51.9|33|14.5|8
rtx 3050|44.6|29.8|12.6|8`;
const older = `
rx 6800|97|69|37|16
rx 7700|92|65|34|16
rx 7650 gre|72|47|19|8
rtx 2080 ti|84|59|31|11
rtx 2080 super|72|50|25|8
rtx 2080|68|47|23|8
rtx 2070 super|64|44|21|8
rtx 2070|57|39|18|8
rtx 2060 super|54|37|17|8
rtx 2060|46|30|11|6
gtx 1660 ti|39|26|10|6
gtx 1660 super|38|25|10|6
gtx 1660|34|22|9|6
gtx 1650 super|31|19|7|4
gtx 1650|23|14|5|4
gtx 1630|13|8|3|4
gtx 1080 ti|62|44|23|11
gtx 1080|47|32|16|8
gtx 1070 ti|44|30|14|8
gtx 1070|39|26|12|8
gtx 1060|28|18|8|6
gtx 1050 ti|17|10|4|4
gtx 1050|14|8|3|2
gt 1030|8|4|2|2
titan xp|64|45|24|12
gtx 980 ti|37|25|12|6
gtx 980|30|20|9|4
gtx 970|26|17|7|4
gtx 960|16|10|4|2
gtx 950|13|8|3|2
gtx 780 ti|25|16|7|3
gtx 780|21|13|6|3
gtx 770|17|10|4|2
gtx 760|14|8|3|2
gtx 750 ti|9|5|2|2
gtx 750|8|4|2|1
gtx 680|16|10|4|2
gtx 670|14|9|4|2
gtx 660|10|6|2|2
gtx 650|5|3|1|1
gtx 560|5|3|1|1
gtx 460|4|2|1|1
gt 730|3|2|1|2
gt 710|2|1|1|2
rx 5700 xt|57|40|19|8
rx 5700|51|35|17|8
rx 5600 xt|46|31|13|6
rx 5500 xt|28|18|7|8
rx 6500 xt|24|13|4|4
rx 6400|17|9|3|4
radeon vii|56|40|21|16
rx vega 64|43|30|14|8
rx vega 56|38|26|12|8
rx 590|30|20|9|8
rx 580|27|18|8|8
rx 570|23|15|6|4
rx 560|12|7|3|4
rx 550|7|4|2|2
rx 480|26|17|7|8
rx 470|22|14|6|4
rx 460|10|6|2|2
r9 390|27|18|8|8
r9 380|18|11|4|4
r9 290|25|17|7|4
r9 280|16|10|4|3
r9 270|12|7|3|2
r7 370|11|7|2|2
r7 260x|8|5|2|2
hd 7970|16|10|4|3
hd 7870|12|7|3|2
hd 7850|10|6|2|2
hd 7770|6|3|1|1
arc a770|55|39|21|16
arc a750|51|35|17|8
arc a580|45|31|15|8
arc a380|18|11|5|6
arc a310|11|7|3|4`;
const integrated = `
radeon 890m|19|12|5|0
radeon 780m|16|10|4|0
radeon 760m|13|8|3|0
radeon 680m|13|8|3|0
radeon 660m|8|5|2|0
vega 11|7|4|2|0
vega 8|6|4|1|0
vega 7|6|4|1|0
arc 140v|18|11|5|0
arc 140t|18|11|5|0
iris xe|7|4|2|0
uhd 770|4|2|1|0
uhd 730|3|2|1|0
uhd 750|4|2|1|0
uhd 630|2.5|1.5|0.7|0
uhd|2.5|1.5|0.7|0
hd 630|2.3|1.4|0.6|0
hd 530|2|1.2|0.5|0
hd 4600|1.5|1|0.4|0
hd 4000|1|0.6|0.3|0
hd 3000|0.6|0.4|0.2|0`;
const GPUS = {};
const add = (text, extra) => text.trim().split('\n').forEach((l) => {
  const [key, a, b, c, v] = l.split('|');
  GPUS[key] = { key, fps: [+a, +b, +c], vram: +v, ...extra };
});
add(tested, {}); add(older, { est: true }); add(integrated, { est: true, integrated: true });
// A bare "AMD Radeon(TM) Graphics" is the small display chip inside Ryzen processors.
GPUS['radeon graphics'] = { key: 'radeon graphics', fps: [3, 2, 1], vram: 0, est: true, integrated: true };

const PRICE_DATE = 'December 2026';
// Cards worth recommending now. usd = lowest US price reported by Tom's Hardware, 21 December 2026.
const GPU_SHOP = [
  { key: 'rtx 5050', name: 'GeForce RTX 5050', usd: 419, psu: 550 },
  { key: 'rtx 5060', name: 'GeForce RTX 5060', usd: 461, psu: 550 },
  { key: 'rx 9060 xt 16gb', name: 'Radeon RX 9060 XT 16GB', usd: 739, psu: 550 },
  { key: 'rx 9070', name: 'Radeon RX 9070', usd: 869, psu: 650 },
  { key: 'rtx 5070', name: 'GeForce RTX 5070', usd: 919, psu: 650 },
  { key: 'rx 9070 xt', name: 'Radeon RX 9070 XT', usd: 999, psu: 750 },
  { key: 'rtx 5070 ti', name: 'GeForce RTX 5070 Ti', usd: 1399, psu: 750 },
  { key: 'rtx 5090', name: 'GeForce RTX 5090', usd: 6999, psu: 1000 },
];
module.exports = { GPUS, GPU_SHOP, PRICE_DATE };

};
defs["cpus"] = (module, require) => {
// score = 1080p gaming score, fastest chip = 100. Exact rows: Tom's Hardware 2026 CPU hierarchy.
const EXACT = {
  '9850x3d': 100, '9800x3d': 97, '9950x3d': 95.7, '9900x3d': 86.9, '7800x3d': 85.6, '7950x3d': 83.9, '7600x3d': 80.6, '7900x3d': 77.1,
  '9950x': 76.9, '9900x': 73.9, '9600x': 72.6, '7950x': 71, '7700x': 70.6, '7900x': 69.2, '7600x': 67.3,
  '14900k': 78.2, '13900k': 76.8, '14700k': 76.4, '13700k': 75.8, '14600k': 72.8, '13600k': 70.9, '12700k': 65.8, '12600k': 60.8, '14400': 58,
  '270k': 77.5, '250k': 73.3, '285k': 71.8, '265k': 70.3, '245k': 67.1, '225': 62.5,
};
// Close estimates for popular chips that table does not list.
const NEAR = { '5800x3d': 66, '5700x3d': 63, '5600x3d': 61, '5500x3d': 59, '9700x': 74, '7500f': 65, '5500': 47, '4500': 40, '12400': 54, '13400': 56, '12100': 48, '13100': 49, '14100': 50 };
const CPU_SHOP = {
  AM4: [
    { score: 53, name: 'Ryzen 5 5600', usd: 157 }, { score: 56, name: 'Ryzen 7 5700X', usd: 194 }, { score: 66, name: 'Ryzen 7 5800X3D' },
  ],
  AM5: [
    { score: 72.6, name: 'Ryzen 5 9600X', usd: 173 }, { score: 80.6, name: 'Ryzen 5 7600X3D', usd: 240 },
    { score: 85.6, name: 'Ryzen 7 7800X3D', usd: 389 }, { score: 97, name: 'Ryzen 7 9800X3D', usd: 410 },
  ],
  LGA1700: [
    { score: 65.8, name: 'Core i7-12700K', usd: null }, { score: 72.8, name: 'Core i5-14600K', usd: 239 }, { score: 76.4, name: 'Core i7-14700K', usd: 379 },
  ],
  LGA1851: [
    { score: 73.3, name: 'Core Ultra 5 250K Plus', usd: 210 }, { score: 77.5, name: 'Core Ultra 7 270K Plus', usd: 290 },
  ],
};
module.exports = { EXACT, NEAR, CPU_SHOP };

};
defs["games"] = (module, require) => {
// Built-in requirements, used until the app has fetched the current ones from Steam.
// name | steam id | min gpu | rec gpu | min cpu | rec cpu | min ram | rec ram | GB | fps the recommended spec aims for
module.exports = `
Fortnite||hd 4000|gtx 960|i3-3225|i5-7300|8|16|40|60
Call of Duty: Warzone|1962663|gtx 1060|rtx 3060|i5-6600|i7-6700k|8|12|110|100
Valorant||hd 4000|gtx 1050 ti|i3-4150|i5-9400|4|8|40|144
Minecraft (Java)||hd 4000|gtx 750 ti|i3-3210|i5-4690|4|8|4|60
League of Legends||hd 4600|gtx 560|i3-3225|i5-3300|4|8|16|60
Roblox||hd 4000|gt 1030|i3-3225|i5-6500|4|8|5|60
Counter-Strike 2|730|uhd 630|gtx 1660|i5-3450|i5-9600|8|16|85|120
Apex Legends|1172470|gtx 960|gtx 970|i3-6300|i5-3570|6|8|75|60
Marvel Rivals|2767030|gtx 1060|rtx 2060 super|i5-6600|i5-10400|16|16|70|60
Overwatch|2357570|gtx 660|gtx 1060|i3-3225|i7-4770|6|8|50|60
Rainbow Six Siege|359550|gtx 960|rtx 2060|i3-8100|i5-8400|8|8|65|60
PUBG: Battlegrounds|578080|gtx 960|gtx 1060|i5-4430|i5-6600|8|16|40|60
Dota 2|570|gt 730|gtx 750 ti|i3-3225|i5-4460|4|8|60|60
Rust|252490|gtx 1050|rtx 3060|i7-3770|i7-4790|12|16|40|60
Helldivers 2|553850|gtx 1050 ti|rtx 2060|i7-4790|i7-9700|8|16|150|60
Palworld|1623730|gtx 1050|rtx 2070|i5-3570|i9-9900|16|32|40|60
Grand Theft Auto V Legacy|271590|uhd 630|gtx 660|i3-3225|i5-3470|4|8|120|60
Grand Theft Auto V Enhanced|3240220|gtx 1630|rtx 3060|i7-4770|i5-9600|8|16|105|60
Red Dead Redemption 2|1174180|gtx 770|gtx 1060|i5-2500|i7-4770|8|12|150|30
Elden Ring|1245620|gtx 1060|gtx 1070|i5-8400|i7-8700|12|16|60|60
Cyberpunk 2077|1091500|gtx 1060|rtx 2060 super|i7-6700|i7-12700|12|16|70|60
Baldur's Gate 3|1086940|gtx 970|rtx 2060 super|i5-4690|i7-8700|8|16|150|60
The Witcher 3: Wild Hunt|292030|gtx 660|gtx 1070|i5-2500|i5-7400|6|8|50|60
Hogwarts Legacy|990080|gtx 960|gtx 1080 ti|i5-6600|i7-8700|16|16|85|60
Starfield|1716740|gtx 1070 ti|rtx 2080|i7-6800|i5-10600|16|16|139|60
Black Myth: Wukong|2358720|gtx 1060|rtx 2060|i5-8400|i7-9700|16|16|130|60
Monster Hunter Wilds|2246340|gtx 1660|rtx 2060 super|i5-10400|i5-10400|16|16|75|60
Clair Obscur: Expedition 33|1903340|gtx 1060|rtx 3060 ti|i7-8700|i7-12700|8|16|55|60
Kingdom Come: Deliverance II|1771300|gtx 1060|rtx 4070|i5-8400|i7-13700|16|24|100|60
Battlefield 6|2807960|rtx 2060|rtx 3060 ti|i5-8400|i7-10700|16|16|80|60
DOOM: The Dark Ages|3017860|rtx 2060 super|rtx 3080|ryzen 7 3700x|i7-12700|16|32|100|60
S.T.A.L.K.E.R. 2|1643320|gtx 1060|rtx 3070 ti|i7-7700|i7-11700|16|32|160|60
Alan Wake 2||rtx 2060|rtx 3060|i5-7600|ryzen 7 3700x|16|16|90|30
Forza Horizon 5|1551360|gtx 970|gtx 1070|i5-4460|i5-8400|8|16|110|60
Stardew Valley|413150|hd 3000|hd 4000|i3-3225|i3-3225|2|4|1|60
Terraria|105600|hd 3000|hd 4000|i3-3225|i3-3225|3|4|1|60
`.trim().split('\n').map((l) => {
  const [name, appid, minGpu, recGpu, minCpu, recCpu, minRam, recRam, gb, fps] = l.split('|');
  return { name, appid: appid || null, minGpu, recGpu, minCpu, recCpu, minRam: +minRam, recRam: +recRam, gb: +gb, target: +fps };
});

};
defs["match"] = (module, require) => {
const { GPUS } = require('../data/gpus');
const { EXACT, NEAR } = require('../data/cpus');
const RES = { '1080p': 0, '1440p': 1, '4K': 2 };
const clean = (s) => String(s || '').toLowerCase().replace(/\((r|tm|c)\)|[®™©]/g, ' ')
  .replace(/\b(rtx|gtx|gt|rx|r9|r7|hd|uhd)[\s-]*(\d)/g, '$1 $2').replace(/(\d{3,4})(ti|xtx|xt|super|gre)\b/g, '$1 $2')
  .replace(/(\d{3,4}) ?ti ?super\b/g, '$1 ti super').replace(/(\d+)\s*gb\b/g, '$1gb').replace(/[^a-z0-9]+/g, ' ').trim();
const KEYS = Object.keys(GPUS).sort((a, b) => b.length - a.length);

// Every card named in a piece of text, in the order it is mentioned.
function findGpus(text) {
  let s = ' ' + clean(text).replace(/\bgeforce (\d{3,4})\b/g, 'gtx $1').replace(/\bintel (uhd|hd) graphics\b/g, '$1')
    .replace(/\b(u?hd) graphics (\d)/g, '$1 $2').replace(/\bvega (\d+) graphics/g, 'vega $1') + ' ';
  const hits = [];
  for (const k of KEYS) {
    let i;
    while ((i = s.indexOf(' ' + k + ' ')) >= 0) {
      hits.push({ i, gpu: GPUS[k] });
      s = s.slice(0, i + 1) + '#'.repeat(k.length) + s.slice(i + 1 + k.length);
    }
  }
  return hits.sort((a, b) => a.i - b.i).map((h) => h.gpu);
}
function matchGpu(name, vramGB) {
  let g = findGpus(name)[0];
  if (!g) return null;
  const big = GPUS[g.key + ' 16gb'];
  if (big && vramGB > 12) g = big;
  const laptop = /laptop|mobile|max-q/i.test(name) || /\b\d{4}M\b/.test(name);
  // Laptop versions share the name but run at lower power.
  return laptop && !g.integrated ? { ...g, laptop, est: true, fps: g.fps.map((f) => f * 0.78) } : { ...g };
}

const INTEL = { 2: 24, 3: 26, 4: 30, 5: 31, 6: 34, 7: 37, 8: 43, 9: 45, 10: 49, 11: 52, 12: 58, 13: 63, 14: 64 };
const RYZEN = { 1: 28, 2: 33, 3: 43, 4: 41, 5: 53, 6: 50, 7: 65, 8: 57, 9: 71 };
function matchCpu(name) {
  const raw = String(name || '').replace(/\((r|tm|c)\)|[®™©]/gi, ' ');
  let m, score, est = true, socket = null;
  if ((m = /\bi([3579])[\s-]*(\d{3,5})([a-z]{0,2}\d?)\b/i.exec(raw))) {
    const tier = +m[1], num = m[2], suf = m[3].toUpperCase();
    if (num.length === 3) return { score: 20, est, socket: 'old' };
    const gen = num.length === 5 ? +num.slice(0, 2) : /^1[0-4]/.test(num) && /^(G|U|P|H)/.test(suf) ? +num.slice(0, 2) : +num[0];
    const mobile = /^(U|P|Y|G)/.test(suf) ? 'low' : /^H/.test(suf) ? 'high' : null;
    const id = num + (suf.startsWith('K') ? 'k' : '');
    if (!mobile && EXACT[id]) { score = EXACT[id]; est = false; }
    else if (!mobile && NEAR[num] && !suf.startsWith('K')) score = NEAR[num];
    else score = (INTEL[gen] || 20) + { 3: -7, 5: 0, 7: 4, 9: 6 }[tier] + (suf.startsWith('K') ? 2 : 0) - (mobile === 'low' ? 14 : mobile ? 5 : 0);
    socket = mobile ? 'laptop' : gen >= 12 ? 'LGA1700' : gen >= 10 ? 'LGA1200' : 'old';
  } else if ((m = /ultra\s*([579])\s*(?:processor\s*)?(\d{3})([a-z]{0,2})/i.exec(raw))) {
    const suf = m[3].toUpperCase(), mobile = /^(H|U|V)/.test(suf);
    const id = m[2] + (suf.startsWith('K') ? 'k' : '');
    if (!mobile && EXACT[id]) { score = EXACT[id]; est = false; }
    else score = ({ 5: 62, 7: 66, 9: 69 })[m[1]] - (mobile ? (suf[0] === 'H' ? 5 : 14) : 0);
    socket = mobile ? 'laptop' : 'LGA1851';
  } else if ((m = /ryzen\s*(?:(\d)|ai\s*(?:max\+?)?\s*(\d?))\s*(?:pro\s*)?(?:hx\s*)?(\d{3,4})\s*([a-z0-9]{0,4})/i.exec(raw))) {
    const num = m[3], suf = m[4].toUpperCase(), tier = +(m[1] || m[2] || 7);
    if (num.length === 3) return { score: 60, est, socket: 'laptop' };
    const gen = +num[0], id = num + suf.toLowerCase(), mobile = /^(U|H)/.test(suf);
    if (EXACT[id]) { score = EXACT[id]; est = false; }
    else if (NEAR[id]) score = NEAR[id];
    else score = (RYZEN[gen] || 30) + ({ 3: -6, 5: 0, 7: 2, 9: 3 }[tier] || 0) - (/^G/.test(suf) && gen < 8 ? 5 : 0) - (/^U/.test(suf) ? 12 : mobile ? 4 : 0);
    socket = mobile ? 'laptop' : gen >= 7 ? 'AM5' : 'AM4';
  } else if (/\bfx[\s-]*\d{4}/i.test(raw)) { score = 17; socket = 'old'; }
  else if (/core\s*2|pentium|celeron|athlon|\ba\d{1,2}-/i.test(raw)) { score = 14; socket = 'old'; }
  else return null;
  return { score, est, socket };
}

// The slower of the two parts sets the pace; near a tie both hold each other back a little.
const cpuCap = (score) => score * 2.4;
const blend = (g, c) => Math.pow(Math.pow(g, -8) + Math.pow(c, -8), -1 / 8);
const systemFps = (gpu, cpu, res) => blend(gpu.fps[RES[res]], cpuCap(cpu.score));
module.exports = { findGpus, matchGpu, matchCpu, cpuCap, systemFps, RES };

};
defs["fixes"] = (module, require) => {
// Step-by-step help for every problem the health check can report.
// actions: ['screen', id, label] opens a Windows screen, ['page', id, label] a RigWingman page, ['link', url, label] a website, ['shop', part, label] price links.
const BIOS = ['Copy these steps to your phone, because the PC will restart.', 'Open Recovery settings and choose Restart now under Advanced startup.', 'Pick Troubleshoot, Advanced options, then UEFI Firmware Settings. This opens the BIOS.'];
const DRIVERS = [['link', 'https://www.nvidia.com/en-us/drivers/', 'NVIDIA drivers'], ['link', 'https://www.amd.com/en/support', 'AMD drivers'], ['link', 'https://www.intel.com/content/www/us/en/download-center/home.html', 'Intel drivers']];
const f = (time, skill, steps, actions = []) => ({ time, skill, steps, actions });
const COOL = ['Shut down, unplug the PC and hold the power button for five seconds.', 'Open the side panel. Blow dust out of the fans and vents with short bursts of canned air. Hold each fan still while you do it.', 'Move the PC off carpet and leave a hand\u2019s width of space behind it.', 'Start the PC and check that every fan spins.', 'Play for ten minutes with the Temps page open and compare.'];
module.exports = {
  'disk-failing': f('Start today', 'Easy', ['Stop installing or downloading anything to this drive.', 'Copy photos, documents and game saves to another drive or the cloud now.', 'Buy a replacement of the same size or larger.', 'Install the new drive, then reinstall Windows or copy your files across.'], [['shop', '1TB NVMe SSD', 'Find a new drive'], ['screen', 'disks', 'See your drives']]),
  'disk-warning': f('Start today', 'Easy', ['Copy your important files to another drive or the cloud.', 'Run Scan again tomorrow. If the warning stays, replace the drive.'], [['shop', '1TB NVMe SSD', 'Find a new drive']]),
  'disk-worn': f('This month', 'Easy', ['Keep a backup of your files from now on.', 'Plan to replace the drive before it reaches 100%.'], [['shop', '1TB NVMe SSD', 'Find a new drive']]),
  'disk-errors': f('15 min', 'Some care', ['Back up your files first.', 'Shut down and unplug the PC. On a desktop, unplug the drive\u2019s cable and push it back in firmly.', 'Open Event Viewer, then Windows Logs, System, to see which drive is named.', 'If errors return within a week, replace that drive.'], [['screen', 'events', 'Open Event Viewer'], ['screen', 'defrag', 'Check your drives']]),
  'disk-full': f('10 min', 'Easy', ['Clear old temporary files on the Tune-up page.', 'Open Installed apps, sort by size, and uninstall games you have finished.', 'Open Storage and turn on Storage Sense so this looks after itself.'], [['page', 'tune', 'Clear temporary files'], ['screen', 'apps', 'Open Installed apps'], ['screen', 'storage', 'Open Storage']]),
  'disk-low': f('10 min', 'Easy', ['Clear old temporary files on the Tune-up page.', 'Open Installed apps, sort by size, and uninstall games you have finished.', 'Open Storage and turn on Storage Sense so this looks after itself.'], [['page', 'tune', 'Clear temporary files'], ['screen', 'apps', 'Open Installed apps'], ['screen', 'storage', 'Open Storage']]),
  'boot-hdd': f('1 to 2 hours', 'Some care', ['Check your motherboard manual for an M.2 slot. If there is none, buy a 2.5-inch SATA SSD.', 'Install the SSD with the PC unplugged.', 'Either install Windows fresh on the SSD, or copy the old drive with the free tool from the SSD\u2019s maker.', 'In the BIOS, set the SSD as the first boot drive.', 'Keep the old drive for storage.'], [['shop', '1TB NVMe SSD', 'Find an SSD']]),
  'ram-low': f('20 min', 'Easy', ['Look on My parts for your memory type and how many slots are free.', 'Buy a matching two-stick kit. Two sticks run faster than one.', 'With the PC unplugged, press the sticks in until both clips click.'], [['page', 'parts', 'See my memory'], ['page', 'planner', 'Try more memory']]),
  'ram-single': f('20 min', 'Easy', ['Find your stick\u2019s part number on My parts.', 'Buy the same stick again, or a new two-stick kit.', 'Put the pair in the second and fourth slots, counting away from the processor.'], [['page', 'parts', 'See my memory']]),
  'ram-slow': f('10 min', 'Some care', [...BIOS, 'Find XMP on Intel boards, or EXPO or DOCP on AMD boards. Choose Profile 1.', 'Save and exit, usually with F10.', 'If the PC will not start, turn it off, wait a minute and try again. Most boards return to safe settings by themselves.'], [['screen', 'recovery', 'Open Recovery settings']]),
  'ram-basic': f('10 min', 'Some care', ['Look up your memory\u2019s part number from My parts to learn its rated speed. If it matches, you are done.', ...BIOS, 'Turn on XMP, EXPO or DOCP, then save and exit.'], [['page', 'parts', 'See my memory'], ['screen', 'recovery', 'Open Recovery settings']]),
  'ram-full': f('2 min', 'Easy', ['Open Tune-up and look at what uses the most memory.', 'Close what you do not need, starting with browser tabs.', 'Turn off apps that start with Windows but that you rarely use.', 'If this keeps happening while you play, more memory will help.'], [['page', 'tune', 'See what is using it']]),
  'screen-60': f('1 min', 'Easy', ['Open the display settings.', 'Under Choose a refresh rate, pick the highest number.', 'If 60 is the highest shown, use a DisplayPort cable, or check that your monitor supports more.'], [['screen', 'display', 'Open display settings']]),
  'wrong-port': f('2 min', 'Easy', ['Turn off the PC and the monitor.', 'Find the graphics card\u2019s ports. They sit side by side, lower than the USB ports.', 'Move the monitor cable there and turn everything back on.', 'Set the refresh rate again, because it can reset.'], [['screen', 'display', 'Open display settings']]),
  'bios-intel': f('30 min', 'Take care', ['Find your motherboard on My parts, then open its page on the maker\u2019s website.', 'Download the newest BIOS and read the maker\u2019s steps for your exact model.', 'Put it on a USB stick, then use the update tool inside the BIOS. It is often called Q-Flash, EZ Flash, M-Flash or Instant Flash.', 'Do not turn the PC off while it runs. If your power often cuts out, wait for a better time.', 'Memory profiles such as XMP or EXPO turn off afterwards, so switch them back on.', 'If the PC already crashes, ask Intel for a replacement. They extended the warranty on these chips to up to five years.'], [['page', 'parts', 'See my motherboard'], ['screen', 'recovery', 'Open Recovery settings']]),
  'bios-ryzen': f('30 min', 'Take care', ['Find your motherboard on My parts, then open its page on the maker\u2019s website.', 'Download the newest BIOS and read the maker\u2019s steps for your exact model.', 'Put it on a USB stick, then use the update tool inside the BIOS. It is often called Q-Flash, EZ Flash, M-Flash or Instant Flash.', 'Do not turn the PC off while it runs. If your power often cuts out, wait for a better time.', 'Memory profiles such as XMP or EXPO turn off afterwards, so switch them back on.'], [['page', 'parts', 'See my motherboard'], ['screen', 'recovery', 'Open Recovery settings']]),
  'gpu-driver': f('10 min', 'Easy', ['Open the site for your card\u2019s brand and let it detect your card, or pick it from the list.', 'Install the driver. The screen may flicker, which is normal.', 'Restart when it finishes.'], DRIVERS),
  'gpu-reset': f('20 min', 'Some care', ['Remove any overclock from the graphics card.', 'Download the newest driver and choose Custom, then Clean installation, if offered.', 'On a desktop, check that the card is fully seated and its power cables are pushed in.', 'If it only happens in one game, check that game\u2019s files in Steam.'], DRIVERS),
  'gpu-hot': f('20 min', 'Easy', COOL, [['page', 'temps', 'Watch temperatures']]),
  'cpu-hot': f('30 min', 'Some care', [...COOL, 'Still hot? The cooler may be loose, or its thermal paste may have dried out. Fresh paste costs a few dollars.'], [['page', 'temps', 'Watch temperatures']]),
  'disk-hot': f('10 min', 'Easy', ['If the drive has a heatsink, check that its plastic film was removed.', 'Improve airflow around the motherboard, since these drives often sit under the graphics card.', 'If it has no heatsink, an M.2 heatsink is a cheap fix.'], [['page', 'temps', 'Watch temperatures']]),
  'hw-errors': f('1 hour', 'Some care', ['In the BIOS, load the default settings to remove any overclock.', 'Run the Windows memory test. It restarts the PC and takes about 20 minutes.', 'If the test finds errors, try one memory stick at a time to find the bad one.', 'If the errors continue, update the BIOS from your motherboard maker\u2019s website.'], [['screen', 'memory', 'Run the memory test'], ['screen', 'events', 'Read the errors']]),
  shutdowns: f('30 min', 'Some care', ['Think back: a power cut or a held power button counts, and is harmless.', 'Record a session on Temps while you play. If a part passes its limit, fix the heat first.', 'Plug the PC straight into the wall, not a power strip.', 'If it only dies under load and temperatures are fine, the power supply is the likely cause.'], [['page', 'temps', 'Record a session'], ['screen', 'events', 'Open Event Viewer']]),
  'device-driver': f('10 min', 'Easy', ['Open Device Manager and look for a yellow triangle.', 'Right-click it and choose Update driver, then Search automatically.', 'If nothing is found, look in Windows Update under Advanced options, Optional updates.'], [['page', 'devices', 'See which device and why'], ['screen', 'devices', 'Open Device Manager'], ['screen', 'update', 'Open Windows Update']]),
  win10: f('1 to 2 hours', 'Easy', ['Back up your files.', 'Open Windows Update. If your PC qualifies, it offers Windows 11 there.', 'If it says no, your processor may be too old, or a security chip called TPM may be switched off in the BIOS.'], [['screen', 'update', 'Open Windows Update'], ['link', 'https://www.microsoft.com/windows/windows-11', 'About Windows 11']]),
  uptime: f('2 min', 'Easy', ['Save your work.', 'Choose Restart, not Shut down. Shut down keeps part of Windows running in the background.'], [['screen', 'restart', 'Restart my PC']]),
};

};
defs["shape"] = (module, require) => {
// Windows sometimes leaves things out or answers oddly. This gives the rest of RigWingman the same tidy shape every time.
const num = (v, d = null) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? n : d; };
const str = (v, d = null) => { const s = typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f]/g, ' ').trim() : ''; return s && s !== 'NaN' ? s.slice(0, 200) : d; };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), list = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : []).filter((x) => x && typeof x === 'object' && !Array.isArray(x)), date = (v) => { const s = str(v); return s && Number.isFinite(Date.parse(s)) ? s : null; };
const known = (v) => { const s = str(v, ''); return /^(none|unknown|undefined|not specified|to be filled.*|default string|n\/a|0+)$/i.test(s) ? '' : s; };
function scan(raw) {
  const r = obj(raw), y = obj(r.system), c = obj(r.cpu), b = obj(r.board), m = obj(r.ram), e = obj(r.events);
  return {
    admin: r.admin === true, errors: (Array.isArray(r.errors) ? r.errors : []).map((x) => str(x)).filter(Boolean), steamPath: str(r.steamPath), fastPort: typeof r.fastPort === 'boolean' ? r.fastPort : null,
    system: { maker: str(y.maker), model: str(y.model), os: str(y.os), build: str(y.build), uptimeHours: num(y.uptimeHours), laptop: y.laptop === true },
    cpu: { name: str(c.name, 'Unknown processor'), cores: num(c.cores), threads: num(c.threads), clockMHz: num(c.clockMHz), socket: str(c.socket) }, board: { maker: str(b.maker), model: str(b.model), bios: str(b.bios), biosDate: date(b.biosDate) },
    gpus: list(r.gpus).map((g) => ({ name: str(g.name, 'Unknown graphics card'), vramGB: num(g.vramGB, 0), driver: str(g.driver), driverDate: date(g.driverDate), width: num(g.width), height: num(g.height), hz: num(g.hz) })),
    ram: { totalGB: num(m.totalGB, 0), slots: num(m.slots), sticks: list(m.sticks).map((x) => ({ gb: num(x.gb), rated: num(x.rated), running: num(x.running), type: num(x.type), maker: known(x.maker), part: known(x.part), slot: str(x.slot, '') })) },
    disks: list(r.disks).map((d, i) => ({ id: str(d.id, 'x' + i), name: str(d.name, 'Unnamed drive'), media: str(d.media, ''), bus: str(d.bus, ''), sizeGB: num(d.sizeGB, 0), health: str(d.health, ''), wear: num(d.wear) })),
    volumes: list(r.volumes).filter((v) => str(v.id) && num(v.sizeGB) > 0 && num(v.freeGB) != null).map((v) => ({ id: str(v.id), label: str(v.label, ''), sizeGB: num(v.sizeGB), freeGB: num(v.freeGB), system: v.system === true, disk: str(v.disk) })),
    badDevices: list(r.badDevices).filter((x) => num(x.code) > 0).map((x) => ({ name: str(x.name), code: num(x.code) })), events: { crashes: num(e.crashes), hardware: num(e.hardware), disk: num(e.disk), gpuReset: num(e.gpuReset) },
  };
}
const LIVE = ['cpuTemp', 'cpuLoad', 'cpuMaxCore', 'cpuPower', 'gpuTemp', 'gpuHot', 'gpuLoad', 'gpuFan', 'gpuPower', 'vramUsed', 'vramTotal', 'vramLoad', 'ramLoad', 'ramUsed', 'boardTemp'];
function live(raw) {
  if (!raw || typeof raw !== 'object') return null; const o = { ...raw }; for (const k of LIVE) o[k] = num(raw[k]);
  o.gpuName = str(raw.gpuName); o.drives = list(raw.drives).map((d) => ({ name: str(d.name, 'A drive'), temp: num(d.temp), life: num(d.life) })); o.fans = list(raw.fans).filter((f) => num(f.rpm) > 0).map((f) => ({ name: str(f.name, 'Fan'), rpm: num(f.rpm) })); return o;
}
module.exports = { scan, live };

};
defs["score"] = (module, require) => {
const { systemFps } = require('./match');
// One number for the whole PC: estimated frame rates against the fastest card tested (1000 = that card with a top processor).
// The square root spreads ordinary PCs across the middle of the scale. So double the score means about four times the frames.
const TOP = { '1080p': 203.8, '1440p': 167.3, '4K': 110.8 }, WEIGHT = { '1080p': .4, '1440p': .35, '4K': .25 };
function score(rig) {
  const g = rig.gpu && rig.gpu.match, c = rig.cpu.match; if (!g || !c) return null;
  const fps = Object.fromEntries(Object.keys(TOP).map((r) => [r, Math.round(systemFps(g, c, r))]));
  const points = Math.max(1, Math.min(1000, Math.round(Math.sqrt(Object.keys(TOP).reduce((n, r) => n + (Math.min(1, fps[r] / TOP[r]) * WEIGHT[r]), 0)) * 1000)));
  const tier = fps['4K'] >= 60 ? ['4K ready', 'Runs demanding games at 4K, at about 60 fps or better.'] : fps['1440p'] >= 60 ? ['1440p ready', 'Runs demanding games at 1440p, at about 60 fps or better.'] : fps['1080p'] >= 60 ? ['1080p ready', 'Runs demanding games at 1080p, at about 60 fps or better.'] : fps['1080p'] >= 30 ? ['Good for lighter games', 'Great for esports and older games. Demanding ones need lower settings.'] : ['Starter PC', 'Best with light and classic games.'];
  return { points, tier: tier[0], text: tier[1], fps, est: !!(g.est || c.est) };
}
module.exports = { score };

};
defs["analyze"] = (module, require) => {
const { matchGpu, matchCpu, cpuCap, systemFps, findGpus, RES } = require('./match');
const { GPUS, GPU_SHOP, PRICE_DATE } = require('../data/gpus');
const { CPU_SHOP } = require('../data/cpus');
const FIXES = require('./fixes'), SHAPE = require('./shape');
const RAM_TYPE = { 20: 'DDR', 21: 'DDR2', 24: 'DDR3', 26: 'DDR4', 27: 'LPDDR', 28: 'LPDDR2', 29: 'LPDDR3', 30: 'LPDDR4', 34: 'DDR5', 35: 'LPDDR5' };

// Windows PowerShell 5 sometimes writes a list as {value:[...],Count:n}. Turn those back into lists.
function normalize(x) {
  if (Array.isArray(x)) return x.map(normalize);
  if (x && typeof x === 'object') {
    if (Array.isArray(x.value) && 'Count' in x) return x.value.map(normalize);
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, normalize(v)]));
  }
  return x;
}

function describe(rawScan) {
  const s = SHAPE.scan(normalize(rawScan));
  s.gpus = [].concat(s.gpus || []).map((g) => ({ ...g, match: matchGpu(g.name, g.vramGB) }));
  // The strongest card does the gaming, even when the monitor hangs off the built-in one.
  const gpu = [...s.gpus].sort((a, b) => (b.match ? b.match.fps[0] : 0) - (a.match ? a.match.fps[0] : 0))[0] || null;
  const screen = s.gpus.filter((g) => g.width).sort((a, b) => b.width - a.width)[0];
  s.disks = [].concat(s.disks || []); s.volumes = [].concat(s.volumes || []); s.badDevices = [].concat(s.badDevices || []);
  s.ram = s.ram || { totalGB: 0, sticks: [] }; s.ram.sticks = [].concat(s.ram.sticks || []);
  s.ram.kind = RAM_TYPE[(s.ram.sticks[0] || {}).type] || null;
  s.system = s.system || {}; s.cpu = s.cpu || { name: 'Unknown processor' }; s.board = s.board || {}; s.events = s.events || {};
  s.cpu.match = matchCpu(s.cpu.name);
  s.gpu = gpu;
  s.screen = screen ? { width: screen.width, height: screen.height, hz: screen.hz } : null;
  s.nativeRes = !screen || screen.height <= 1200 ? '1080p' : screen.height <= 1600 ? '1440p' : '4K';
  const sys = s.volumes.find((v) => v.system);
  s.bootDisk = (sys && s.disks.find((d) => d.id === sys.disk)) || (s.disks.length === 1 ? s.disks[0] : null);
  return s;
}

function balance(s, res) {
  const g = s.gpu && s.gpu.match, c = s.cpu.match;
  if (!g || !c) return { known: false, title: 'Balance unknown', text: `RigWingman does not recognize your ${!g ? 'graphics card' : 'processor'} yet, so it cannot compare the two. Pick the closest match under Settings, or use "Check while I play" under Temps.` };
  const gf = g.fps[RES[res]], cf = cpuCap(c.score);
  const limiter = gf <= cf ? 'gpu' : 'cpu';
  const gap = 1 - Math.min(gf, cf) / Math.max(gf, cf);
  const fps = Math.round(systemFps(g, c, res));
  const out = { known: true, limiter, gap, fps, gpuFps: Math.round(gf), cpuFps: Math.round(cf), est: !!(g.est || c.est) };
  if (gap < 0.15) return { ...out, limiter: null, title: 'Well balanced', text: `At ${res} your processor and graphics card are closely matched. Neither one is wasting the other.` };
  if (limiter === 'gpu' && g.integrated) return { ...out, title: 'Your graphics are built into the processor', text: s.system && s.system.laptop ? 'That is fine for light and older games. In a laptop it cannot be swapped, so for big games use low settings at 720p, or play them from the cloud.' : 'That is fine for light and older games. Adding a graphics card would change this PC more than anything else.' };
  if (limiter === 'gpu' && s.system && s.system.laptop) return { ...out, title: 'Your graphics chip sets the pace', text: 'That is normal in a gaming laptop. It cannot be swapped, so lower the graphics settings for more frames, and always play plugged in.' };
  if (limiter === 'gpu') return { ...out, title: 'Your graphics card sets the pace', text: gap < 0.5
    ? `That is how a healthy gaming PC behaves at ${res}. Lowering graphics settings will raise your frame rate.`
    : `At ${res} your processor could handle far more frames than the graphics card can draw. A faster graphics card would help most.` };
  return { ...out, title: 'Your processor is holding back your graphics card', text: `At ${res} the graphics card could draw about ${Math.round(gap * 100)}% more than the processor can feed it. Playing at a higher resolution, or a faster processor, puts that power to use.`.replace(/about \d+%/, `about ${Math.round((gf / cf - 1) * 100)}%`) };
}

const TEMP = { cpu: [80, 92], gpu: [80, 88], disk: [65, 78], hot: [95, 105] };
const tempLevel = (kind, v) => (v == null ? null : v >= TEMP[kind][1] ? 'bad' : v >= TEMP[kind][0] ? 'warn' : 'good');

function health(s, live, hidden = []) {
  const L = [];
  const add = (id, level, part, title, why, fix, cost) => L.push({ id, level, part, title, why, fix, cost: cost || null, ...(FIXES[id] || {}) });
  for (const d of s.disks) {
    if (/unhealthy/i.test(d.health)) add('disk-failing', 'bad', 'disk', `${d.name} is failing`, 'Windows reports this drive as unhealthy. Drives in this state can stop working without warning.', 'Copy anything you care about to another drive today, then replace this one.');
    else if (/warning/i.test(d.health)) add('disk-warning', 'bad', 'disk', `${d.name} is showing warning signs`, 'Windows has flagged this drive.', 'Back up your files now and plan to replace the drive.');
    if (d.wear != null && d.wear >= 80 && d.wear <= 100) add('disk-worn', 'warn', 'disk', `${d.name} has used ${d.wear}% of its rated life`, 'SSDs wear out slowly as they are written to.', 'Keep a backup and plan a replacement.');
  }
  for (const v of s.volumes) {
    const pct = v.freeGB / v.sizeGB;
    if (v.system && (pct < 0.1 || v.freeGB < 20)) add(v.freeGB < 30 ? 'disk-full' : 'disk-low', v.freeGB < 30 ? 'warn' : 'info', 'disk', `Drive ${v.id} is ${v.freeGB < 30 ? 'almost full' : 'getting full'} (${v.freeGB} GB left)`, 'Windows needs free space for updates and temporary files. A full drive slows the whole PC down.', 'Open Settings > System > Storage, run Temporary files, and uninstall games you have finished.', 'Free');
  }
  if (s.bootDisk && /hdd/i.test(s.bootDisk.media)) add('boot-hdd', 'warn', 'disk', 'Windows runs from a hard drive', 'A spinning hard drive is the biggest cause of slow startups and long loading screens.', 'Move Windows to an SSD. It is the most noticeable upgrade this PC can get.');
  const st = s.ram.sticks;
  if (s.ram.totalGB && s.ram.totalGB < 16) add('ram-low', 'warn', 'ram', `${s.ram.totalGB} GB of memory is low for new games`, 'Many current games ask for 16 GB. Running short causes stutter.', 'Move to 16 GB, or 32 GB if you keep a browser and Discord open.');
  if (st.length === 1 && !s.system.laptop) add('ram-single', 'warn', 'ram', 'Memory is running on one stick', 'Two matching sticks give the processor twice the path to memory, which helps frame rates.', 'Add a matching stick, or swap to a two-stick kit.');
  const run = st.length ? Math.min(...st.map((x) => x.running || Infinity)) : Infinity, rated = st.length ? Math.max(...st.map((x) => x.rated || 0)) : 0;
  const fixXmp = 'Restart, press Delete or F2 to enter the BIOS, and turn on XMP (Intel) or EXPO/DOCP (AMD). Save and exit.';
  if (isFinite(run) && rated - run > 100) add('ram-slow', 'warn', 'ram', `Memory runs at ${run} but is rated for ${rated}`, 'You paid for faster memory than you are using.', fixXmp, 'Free');
  else if (!s.system.laptop && ((s.ram.kind === 'DDR4' && run <= 2666) || (s.ram.kind === 'DDR5' && run <= 4800))) add('ram-basic', 'info', 'ram', `Memory is at a basic speed (${run} MT/s)`, 'Most gaming memory is sold with a faster profile that is off by default.', `Check the speed printed on your memory. If it is higher than ${run}: ${fixXmp.toLowerCase().replace('bios', 'BIOS').replace('xmp (intel)', 'XMP (Intel)').replace('expo/docp (amd)', 'EXPO/DOCP (AMD)').replace('delete or f2', 'Delete or F2')}`, 'Free');
  if (s.screen && s.screen.hz && s.screen.hz <= 60 && !s.system.laptop) add('screen-60', 'info', 'screen', `Your monitor is running at ${s.screen.hz} Hz`, 'Gaming monitors often start at 60 Hz until you change it, so you may be missing smoother motion.', 'Open Settings > System > Display > Advanced display and pick the highest refresh rate offered.', 'Free');
  if (s.gpu && s.gpu.driverDate) {
    const age = (Date.now() - Date.parse(s.gpu.driverDate)) / 864e5;
    if (age > 270 && s.gpu.match && !s.gpu.match.integrated) add('gpu-driver', 'info', 'gpu', `Graphics driver is ${Math.floor(age / 30.4)} months old`, 'Newer drivers bring fixes and better performance in new games.', 'Update through the NVIDIA app, AMD Software, or Intel Graphics Software.', 'Free');
  }
  const e = s.events;
  if (e.hardware > 0) add('hw-errors', e.hardware > 5 ? 'bad' : 'warn', 'cpu', `Windows logged ${e.hardware} hardware error${e.hardware > 1 ? 's' : ''} this month`, 'These come from the processor, memory or a card slot. Unstable overclocks are a common cause.', 'Return any overclock to default. If errors continue, run Windows Memory Diagnostic from the Start menu.');
  if (e.crashes > 1) add('shutdowns', e.crashes > 4 ? 'bad' : 'warn', 'system', `This PC shut down unexpectedly ${e.crashes} times this month`, 'Causes include power cuts, holding the power button, overheating or a weak power supply.', 'If it happens while gaming, watch temperatures here first. If they look fine, suspect the power supply.');
  if (e.disk > 0) add('disk-errors', 'warn', 'disk', `Windows logged ${e.disk} drive error${e.disk > 1 ? 's' : ''} this month`, 'A loose cable or an ageing drive can cause these.', 'Back up your files. On a desktop, reseat the drive cable.');
  if (e.gpuReset > 2) add('gpu-reset', 'warn', 'gpu', `The graphics driver restarted ${e.gpuReset} times this month`, 'That shows up as a black flash or a game crash.', 'Reinstall the graphics driver and remove any graphics overclock.');
  for (const b of s.badDevices.slice(0, 3)) add('device-driver', 'info', 'system', `${b.name || 'A device'} has a driver problem`, `Windows reports error code ${b.code} for it.`, 'Open Device Manager, right-click the device, and choose Update driver.', 'Free');
  const own = s.gpus.find((g) => g.match && !g.match.integrated);
  if (own && !s.system.laptop && !own.width && s.gpus.some((g) => g.width && g.match && g.match.integrated)) add('wrong-port', 'bad', 'gpu', 'Your monitor is not plugged into your graphics card', `The picture comes from the small chip in your processor, so games may ignore your ${own.name}.`, 'Move the monitor cable to a port on the graphics card, lower down on the back of the PC.', 'Free');
  // Two processor families can be damaged for good by an old BIOS, so an old date is worth a warning even when all seems well.
  const bios = Date.parse(s.board.biosDate || ''), chip = s.cpu.name || '';
  if (!s.system.laptop && bios < Date.parse('2024-10-01') && /\bi(5-1[34]600K|7-1[34]700|9-1[34]900)(?!H)/i.test(chip)) add('bios-intel', 'bad', 'cpu', 'Your BIOS is too old for this processor', 'Some 13th and 14th generation Intel chips slowly damage themselves and start to crash. Intel fixed the cause in a BIOS update from late 2024, and yours is older. The update cannot undo damage, so sooner is better.', 'Update the BIOS from your motherboard maker.', 'Free');
  if (!s.system.laptop && bios < Date.parse('2023-05-15') && /Ryzen \d 7\d00X3D/i.test(chip)) add('bios-ryzen', 'bad', 'cpu', 'Your BIOS is too old for this processor', 'Early BIOS versions could give Ryzen 7000X3D chips too much voltage and burn them out. AMD limited it in a BIOS update from May 2023, and yours is older.', 'Update the BIOS from your motherboard maker.', 'Free');
  if (/Windows 10\b/.test(s.system.os || '')) add('win10', 'warn', 'system', 'Windows 10 no longer gets regular security updates', 'Microsoft ended free support in October 2025, so new security holes stay open.', 'Move to Windows 11 if this PC supports it. It is a free upgrade.', 'Free');
  if (s.system.uptimeHours > 24 * 10) add('uptime', 'info', 'system', `This PC has not restarted in ${Math.floor(s.system.uptimeHours / 24)} days`, 'A restart clears stuck programs and finishes updates.', 'Save your work and restart.', 'Free');
  if (live) {
    if (live.ramLoad >= 90) add('ram-full', 'warn', 'ram', `Memory is ${Math.round(live.ramLoad)}% full right now`, 'When memory fills up, Windows uses your drive instead, which causes stutter.', 'Close programs you are not using. Browsers are often the biggest.', 'Free');
    const t = (kind, v, part, name) => {
      const lv = tempLevel(kind, v);
      if (lv === 'warn' || lv === 'bad') add(`${part}-hot`, lv, part, `${name} is ${lv === 'bad' ? 'too hot' : 'running warm'} (${Math.round(v)}°C)`, 'Hot parts slow themselves down to stay safe, which costs frame rate.', part === 'cpu' ? 'Clear dust from the cooler, check its fan spins, and give the case some airflow. Old thermal paste can also be the cause.' : 'Clear dust from the fans and leave space around the PC for air.');
    };
    t('cpu', live.cpuTemp, 'cpu', 'Processor'); t('gpu', live.gpuTemp, 'gpu', 'Graphics card');
    for (const d of live.drives || []) t('disk', d.temp, 'disk', d.name);
  }
  // Urgent problems always stay on the list.
  const skipped = L.filter((x) => x.level !== 'bad' && hidden.includes(x.id)).length;
  if (skipped) L.splice(0, L.length, ...L.filter((x) => x.level === 'bad' || !hidden.includes(x.id)));
  const rank = { bad: 0, warn: 1, info: 2 };
  L.sort((a, b) => rank[a.level] - rank[b.level]);
  const bad = L.filter((x) => x.level === 'bad').length, warn = L.filter((x) => x.level === 'warn').length;
  const verdict = bad ? 'Needs attention' : warn > 2 ? 'Some things to fix' : warn ? 'Healthy, with a few fixes' : 'Healthy';
  return { issues: L, hidden: skipped, verdict, level: bad ? 'bad' : warn ? 'warn' : 'good' };
}

const free = (s) => Math.max(0, ...s.volumes.map((v) => v.freeGB));
function gameVerdict(game, s, res) {
  const g = s.gpu && s.gpu.match, c = s.cpu.match;
  const P = (k) => (typeof k === 'string' ? findGpus(k)[0] : k), C = (k) => (typeof k === 'string' ? matchCpu(k) : k);
  const mg = P(game.minGpu), rg = P(game.recGpu) || mg, mc = C(game.minCpu), rc = C(game.recCpu) || mc;
  if (!g || !c || !rg || !rc) return { level: 'unknown', label: 'Cannot tell', notes: ['The requirements or your parts could not be matched. Compare them by eye below.'] };
  const i = RES[res], scale = g.fps[i] / g.fps[0];
  const notes = [];
  const gNow = g.fps[0] * scale;
  const okGpu = !mg || g.fps[0] >= mg.fps[0] * 0.9, okCpu = !mc || c.score >= mc.score * 0.85;
  const okRam = !game.minRam || s.ram.totalGB >= game.minRam * 0.9;
  const limGpu = gNow / rg.fps[0], limCpu = (c.score / rc.score) * 1.25;
  const fps = Math.round((game.target || 60) * Math.min(limGpu, limCpu));
  const limiter = limGpu <= limCpu ? 'graphics card' : 'processor';
  if (!okGpu) notes.push('Your graphics card is below the minimum.');
  if (!okCpu) notes.push('Your processor is below the minimum.');
  if (!okRam) notes.push(`It needs ${game.minRam} GB of memory and you have ${s.ram.totalGB} GB.`);
  else if (game.recRam && s.ram.totalGB < game.recRam * 0.9) notes.push(`It recommends ${game.recRam} GB of memory. You may see stutter with ${s.ram.totalGB} GB.`);
  if (game.gb && s.volumes.length && free(s) < game.gb) notes.push(`It needs ${game.gb} GB free. Your roomiest drive has ${free(s)} GB.`);
  let level, label;
  // Official minimums are written for a smooth picture. A PC a little below them often still runs the game small and plain, so that is said instead of a flat no.
  const close = !okRam ? false : g.fps[0] >= (mg ? mg.fps[0] * .4 : 0) && (!mc || c.score >= mc.score * .7) && !(mg && /^rtx|^arc/.test(mg.key || ''));
  if ((!okGpu || !okCpu) && close) { level = 'try'; label = 'Worth a try at 720p'; notes.length = 0; notes.push(`Your ${!okGpu ? 'graphics are' : 'processor is'} a little below the official minimum. It can still run at 1280 x 720 with everything on Low, but do not expect it to be smooth all the time.`); if (game.gb && s.volumes.length && free(s) < game.gb) notes.push(`It needs ${game.gb} GB free. Your roomiest drive has ${free(s)} GB.`); }
  else if (!okGpu || !okCpu || !okRam) { level = 'no'; label = 'Below minimum'; }
  else if (Math.min(limGpu, limCpu) >= 1.6) { level = 'max'; label = 'Maximum settings'; }
  else if (Math.min(limGpu, limCpu) >= 0.95) { level = 'high'; label = 'High settings'; }
  else if (Math.min(limGpu, limCpu) >= 0.6) { level = 'med'; label = 'Medium settings'; }
  else { level = 'low'; label = 'Low settings'; }
  return { level, label, fps: level === 'no' || level === 'try' ? null : Math.min(fps, 300), limiter, notes, card: Math.round((game.target || 60) * limGpu), chip: Math.round((game.target || 60) * limCpu) };
}

function upgrades(s, res, budget) {
  const g = s.gpu && s.gpu.match, c = s.cpu.match, out = { priceDate: PRICE_DATE, groups: [], note: null };
  const cap = budget || Infinity;
  if (s.bootDisk && /hdd/i.test(s.bootDisk.media)) out.groups.push({ part: 'disk', first: true, title: 'Move Windows to an SSD', why: 'Your PC starts from a hard drive. An SSD makes everything load faster.', items: [{ name: '1TB NVMe SSD', tag: 'Best first upgrade', detail: 'If your motherboard has no M.2 slot, get a 2.5-inch SATA SSD instead.' }] });
  if (s.ram.totalGB && s.ram.totalGB < 16) out.groups.push({ part: 'ram', first: true, title: 'Add memory', why: `You have ${s.ram.totalGB} GB. 16 GB is the working minimum for new games.`, items: [{ name: `16GB (2x8GB) ${s.ram.kind || ''} memory kit`.replace('  ', ' '), tag: 'Enough for most games', detail: 'Match the type your motherboard takes. DDR4 and DDR5 do not fit each other.' }, { name: `32GB (2x16GB) ${s.ram.kind || ''} memory kit`.replace('  ', ' '), tag: 'Room to spare', detail: 'Better if you stream or keep many apps open.' }] });
  if (s.system.laptop) { out.note = 'This is a laptop, so the processor and graphics card are fixed in place. Memory and storage are often the only parts you can change. Check your model before buying.'; return out; }
  if (!g || !c) { out.note = 'RigWingman does not recognize one of your main parts, so it cannot estimate gains from a new graphics card or processor.'; return out; }
  const now = systemFps(g, c, res);
  const mk = (x, fps, extra) => ({ name: x.name, usd: x.usd || null, fps: Math.round(fps), gain: Math.round((fps / now - 1) * 100), ...extra });
  const cards = GPU_SHOP.map((x) => mk(x, systemFps(GPUS[x.key], c, res), { detail: `Look for a ${x.psu} W or larger power supply.`, wasted: GPUS[x.key].fps[RES[res]] > cpuCap(c.score) * 1.15 })).filter((x) => x.gain >= 20 && x.usd <= cap);
  const chips = (CPU_SHOP[c.socket] || []).map((x) => mk(x, systemFps(g, { score: x.score }, res), { detail: `Fits your ${c.socket} motherboard. Update the BIOS before swapping.` })).filter((x) => x.gain >= 10 && (!x.usd || x.usd <= cap));
  const pick = (list) => {
    if (!list.length) return [];
    const priced = list.filter((x) => x.usd), by = (f) => [...(priced.length ? priced : list)].sort(f)[0];
    const value = by((a, b) => (b.gain / (b.usd || 1)) - (a.gain / (a.usd || 1))), fast = [...list].sort((a, b) => b.gain - a.gain)[0];
    // The biggest gain is only worth naming if a cheaper part does not land within a few percent of it.
    const top = [...list].filter((x) => x.gain >= fast.gain - 5).sort((a, b) => (a.usd || 0) - (b.usd || 0))[0];
    const mid = list.filter((x) => x !== value && x !== top && x.gain > value.gain && x.gain < top.gain).sort((a, b) => (b.gain / (b.usd || 1)) - (a.gain / (a.usd || 1)))[0];
    const r = [{ ...value, tag: priced.length ? 'Most frames per dollar' : 'Good step up' }];
    if (mid) r.push({ ...mid, tag: 'In between' });
    if (top !== value) r.push({ ...top, tag: 'Biggest jump' });
    return r;
  };
  const gpuGroup = { part: 'gpu', title: 'Graphics card', why: `Your ${s.gpu.name} manages about ${Math.round(g.fps[RES[res]])} fps in demanding games at ${res}.`, items: pick(cards) };
  const cpuGroup = { part: 'cpu', title: 'Processor', why: `Your processor can feed about ${Math.round(cpuCap(c.score))} fps in demanding games.`, items: pick(chips) };
  const cpuLimits = cpuCap(c.score) < g.fps[RES[res]] * 0.85;
  if (cpuLimits && !chips.length) {
    if (!CPU_SHOP[c.socket]) cpuGroup.items = [{ name: 'Ryzen 5 9600X', usd: 173, tag: 'New platform', detail: 'Nothing faster fits your motherboard. Going further also means a new AM5 motherboard and DDR5 memory, so price all three together.', gain: Math.round((systemFps(g, { score: 72.6 }, res) / now - 1) * 100), fps: Math.round(systemFps(g, { score: 72.6 }, res)) }];
  }
  const pair = (cpuLimits ? [cpuGroup, gpuGroup] : [gpuGroup, cpuGroup]).filter((x) => x.items.length);
  if (pair[0] && !out.groups.length) pair[0].first = true;
  out.groups.push(...pair);
  if (!pair.length) out.note = budget ? `Nothing within $${budget} would make a clear difference at ${res}. Save your money, or raise the budget.` : `Nothing on sale today would make a clear difference at ${res}. Save your money.`;
  return out;
}

// Turn samples taken during play into an answer.
function judgeSession(samples, frames) {
  const busy = samples.filter((x) => x.gpuLoad != null || x.cpuLoad != null);
  if (busy.length < 5) return { title: 'Not enough data', text: 'Record at least a minute of actual gameplay.', part: null };
  const avg = (k) => { const v = busy.map((x) => x[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const max = (k) => { const v = busy.map((x) => x[k]).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
  const st = { seconds: busy.length * 2, gpuLoad: avg('gpuLoad'), cpuLoad: avg('cpuLoad'), cpuPeakCore: avg('cpuMaxCore'), ramLoad: max('ramLoad'), vram: max('vramLoad'), cpuTemp: max('cpuTemp'), gpuTemp: max('gpuTemp') };
  if (frames) { st.fps = frames.fps; st.low = frames.low; }
  const side = [];
  if (frames && frames.fps >= 30 && frames.low < frames.fps * .45) side.push(`It hitched: ${frames.fps} fps on average, but the slowest moments fell to ${frames.low}. Try the Stutter steps on Fix it.`);
  if (st.ramLoad >= 92) side.push('Memory filled up. More memory would reduce stutter.');
  if (st.vram >= 95) side.push('Graphics memory filled up. Lower texture quality first.');
  if (tempLevel('cpu', st.cpuTemp) === 'bad') side.push(`The processor reached ${Math.round(st.cpuTemp)}°C and probably slowed itself down.`);
  if (tempLevel('gpu', st.gpuTemp) === 'bad') side.push(`The graphics card reached ${Math.round(st.gpuTemp)}°C and probably slowed itself down.`);
  const done = (part, title, text) => ({ part, title, text, side, stats: st });
  // How long the card worked on each frame is the surest sign of all.
  if (frames && frames.gpuBusy >= 92) return done('gpu', 'The graphics card was the limit', 'It worked through every frame without a break, which is normal and healthy. Lower graphics settings or resolution for more frames.');
  if (st.gpuLoad == null) return done(null, 'Graphics card load was not readable', 'Without it RigWingman cannot name the limit.');
  if (st.gpuLoad >= 90) return done('gpu', 'The graphics card was the limit', 'It ran flat out, which is normal and healthy. Lower graphics settings or resolution for more frames.');
  if (st.cpuLoad >= 85 || st.cpuPeakCore >= 90) return done('cpu', 'The processor was the limit', 'The graphics card sat waiting. Lower crowd, view distance and physics settings, or raise the resolution at no cost.');
  if (st.gpuLoad < 30) return done(null, 'This looked like idle time', 'The graphics card was barely used. Record while you are in a match, not a menu.');
  return done(null, 'Nothing was maxed out', 'A frame rate cap or V-Sync is the usual reason. If the game still felt slow, one processor core may be the limit.');
}
module.exports = { describe, balance, health, gameVerdict, upgrades, judgeSession, tempLevel, normalize };

};
defs["plan"] = (module, require) => {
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

};
window.RS = { games: need('games'), plan: need('plan'), judge: need('analyze').gameVerdict, score: need('score').score };
})();
(() => { 'use strict';
const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const LV = [['max', 'Maximum settings'], ['high', 'High settings'], ['med', 'Medium settings'], ['low', 'Low settings'], ['no', 'Below minimum']], gpus = RS.plan.gpuList(), cpus = RS.plan.CPU_NAMES;
for (const g of gpus) $('gpu').append(new Option(g.name, g.id)); for (const c of cpus) $('cpu').append(new Option(c, c));
const q = new URLSearchParams(location.search), pick = (id, v, d) => { const s = $(id); s.value = v && [...s.options].some((o) => o.value === v) ? v : d; };
pick('gpu', q.get('gpu'), 'rtx 3060'); pick('cpu', q.get('cpu'), 'Ryzen 5 5600X'); pick('ram', q.get('ram'), '16'); pick('res', q.get('res'), '1080p');
const link = () => location.origin + location.pathname + '?' + new URLSearchParams({ gpu: $('gpu').value, cpu: $('cpu').value, ram: $('ram').value, res: $('res').value });
function paint(save) {
  const rig = RS.plan.withParts({ cpu: {}, gpu: null, ram: {}, volumes: [], system: {} }, { gpu: $('gpu').value, cpu: $('cpu').value, ram: $('ram').value }), res = $('res').value;
  const list = RS.games.map((g) => ({ g, v: RS.judge(g, rig, res) })), at = (k) => LV.findIndex((x) => x[0] === k), can = list.filter((x) => !['no', 'unknown'].includes(x.v.level)).length, s = RS.score(rig);
  list.sort((a, b) => at(a.v.level) - at(b.v.level) || a.g.name.localeCompare(b.g.name));
  $('sum').textContent = `This PC can run ${can} of ${list.length} games at ${res}`; $('score').textContent = s ? `RigWingman score: ${s.points} out of 1,000. ${s.tier}.` : '';
  $('list').replaceChildren(...list.map(({ g, v }) => { const r = el('div', 'game ' + v.level), d = el('div'); d.append(el('h3', '', g.name), el('p', '', v.notes[0] || (v.level === 'max' ? 'Plenty of room to spare.' : `The ${v.limiter} sets the limit.`))); const n = el('div', 'n'); n.append(el('b', '', v.label), el('span', '', v.fps ? `about ${v.fps} fps` : '')); r.append(d, n); return r; }));
  if (save) history.replaceState(null, '', link());
}
for (const id of ['gpu', 'cpu', 'ram', 'res']) $(id).addEventListener('change', () => paint(true)); $('f').addEventListener('submit', (e) => e.preventDefault());
$('share').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link()); $('said').textContent = 'Link copied'; } catch { $('said').textContent = link(); } });
paint(false);
})();
