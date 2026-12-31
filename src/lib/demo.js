// Sample PC for `npm run demo`, so the interface can be worked on without Windows.
const scan = {
  errors: [], admin: false,
  system: { maker: 'Custom', model: 'Desktop', os: 'Microsoft Windows 11 Home', build: '26200', uptimeHours: 31, laptop: false },
  cpu: { name: 'AMD Ryzen 5 3600 6-Core Processor', cores: 6, threads: 12, clockMHz: 3600, socket: 'AM4' },
  board: { maker: 'ASUSTeK COMPUTER INC.', model: 'TUF GAMING B550-PLUS', bios: '3607', biosDate: '2024-03-18' },
  gpus: [{ name: 'NVIDIA GeForce RTX 3060', vramGB: 12, driver: '32.0.15.6094', driverDate: '2025-11-08', width: 2560, height: 1440, hz: 60 }],
  ram: { totalGB: 16, slots: 4, sticks: [{ gb: 8, rated: 3200, running: 2133, type: 26, maker: 'Corsair', part: 'CMK16GX4M2B3200C16', slot: 'DIMM_A2' }, { gb: 8, rated: 3200, running: 2133, type: 26, maker: 'Corsair', part: 'CMK16GX4M2B3200C16', slot: 'DIMM_B2' }] },
  disks: [{ id: '0', name: 'Samsung SSD 970 EVO Plus 1TB', media: 'SSD', bus: 'NVMe', sizeGB: 1000, health: 'Healthy', wear: 6 }, { id: '1', name: 'WDC WD20EZBX', media: 'HDD', bus: 'SATA', sizeGB: 2000, health: 'Healthy', wear: null }],
  volumes: [{ id: 'C:', label: 'Windows', sizeGB: 931, freeGB: 74, system: true, disk: '0' }, { id: 'D:', label: 'Games', sizeGB: 1863, freeGB: 512, system: false, disk: '1' }],
  badDevices: [], events: { crashes: 2, hardware: 0, disk: 0, gpuReset: 0 }, steamPath: null,
};
let n = 0;
function live() {
  n++; const w = (a, b, s) => a + b * Math.sin(n / s);
  return { cpuTemp: w(71, 6, 5), cpuLoad: w(58, 14, 4), cpuMaxCore: w(88, 6, 3), cpuPower: 74, gpuName: 'NVIDIA GeForce RTX 3060', gpuTemp: w(69, 3, 9), gpuHot: 81, gpuLoad: w(95, 3, 4), gpuPower: 163, gpuFan: 1610, vramUsed: 7400, vramTotal: 12288, vramLoad: 60, ramLoad: w(72, 3, 7), ramUsed: 11.5,
    boardTemp: 38, drives: [{ name: 'Samsung SSD 970 EVO Plus 1TB', temp: 47, life: 94 }, { name: 'WDC WD20EZBX', temp: 34, life: null }], fans: [{ name: 'CPU Fan', rpm: 1420 }, { name: 'GPU Fan', rpm: 1610 }, { name: 'Chassis Fan #1', rpm: 880 }], driver: true };
}
module.exports = { scan, live };
module.exports.tools = {
  startup: [{ place: 'user', name: 'Discord', on: true }, { place: 'user', name: 'Steam', on: true }, { place: 'machine', name: 'RtkAudUService', on: true, everyone: true }, { place: 'user', name: 'EpicGamesLauncher', on: false }],
  power: [{ id: 'a', name: 'Balanced', on: true }, { id: 'b', name: 'High performance', on: false }], temp: { mb: 3480, files: 912 }, errors: [],
  apps: [{ name: 'chrome', label: 'Google Chrome', mb: 2210, window: true }, { name: 'Discord', label: 'Discord', mb: 640, window: true }, { name: 'steamwebhelper', label: 'Steam Client WebHelper', mb: 512, window: false }],
};
const wave = (i) => Math.max(0, Math.sin(i / 160));
module.exports.history = Array.from({ length: 1440 }, (_, i) => [Date.now() - (1440 - i) * 6e4, Math.round(52 + 22 * wave(i) + 3 * Math.sin(i / 7)), Math.round(42 + 26 * wave(i)), Math.round(12 + 50 * wave(i)), Math.round(5 + 90 * wave(i))]);
