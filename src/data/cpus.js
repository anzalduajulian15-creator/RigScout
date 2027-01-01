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
