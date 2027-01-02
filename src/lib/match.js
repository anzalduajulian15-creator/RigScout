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
