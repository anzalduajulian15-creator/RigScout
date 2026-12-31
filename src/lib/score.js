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
