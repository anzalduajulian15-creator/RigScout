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
const G = (store, id, name, bg) => ({ store, id, name, key: 'a:b:c', exe: 'C:\\Games\\x.exe', bg });
const H = 36e5, play = (id, ago, mins, cpuTemp, gpuTemp, gpuLoad, limit, title, tips = []) => ({ id, at: Date.now() - ago * H, mins, cpuTemp, gpuTemp, cpuLoad: 61, gpuLoad, limit, title, tips });
module.exports.library = {
  stores: ['steam', 'xbox', 'epic', 'gog', 'riot'], level: 42, me: { id: '0', name: 'NightOwl' }, pic: null, profile: { name: 'NightOwl', motto: 'One more match', colour: 'board', scores: [{ store: 'PlayStation', who: 'night_owl', value: 312, what: 'trophies' }] },
  games: [G('steam', '1245620', 'Elden Ring'), G('steam', '1091500', 'Cyberpunk 2077'), G('steam', '730', 'Counter-Strike 2', 'art/rig.webp'), G('steam', '413150', 'Stardew Valley'), { ...G('xbox', 'h', 'Halo Infinite'), key: 'Demo.Halo_abc!Game' }, { ...G('xbox', 'f', 'Forza Horizon 5'), key: 'Demo.Forza_abc!Game' }, G('epic', 'fn', 'Fortnite'), G('epic', 'rl', 'Rocket League'), G('gog', 'w3', 'The Witcher 3: Wild Hunt'), { ...G('riot', 'valorant', 'Valorant'), key: 'live', exe: 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe' }],
  times: { 1245620: { mins: 5240, last: Date.now() - 50 * H }, 1091500: { mins: 3110, last: Date.now() - 400 * H }, 730: { mins: 41200, last: Date.now() - 3 * H }, 413150: { mins: 9100, last: Date.now() - 900 * H } }, ach: { 1245620: { got: 27, of: 42 }, 1091500: { got: 31, of: 57 }, 730: { got: 1, of: 1 }, 413150: { got: 29, of: 49 } },
  xbox: { at: Date.now(), name: 'NightOwl94', score: 48215, titles: [{ name: 'Halo Infinite', got: 61, score: 1120, max: 1600, last: Date.now() - 20 * H }, { name: 'Forza Horizon 5', got: 40, score: 865, max: 3000, last: Date.now() - 200 * H }, { name: 'Gears 5', got: 38, score: 740, max: 2835, last: 5 }, { name: 'Sea of Thieves', got: 52, score: 910, max: 3560, last: 4 }, { name: 'Halo: The Master Chief Collection', got: 214, score: 2145, max: 7000, last: 3 }] },
  plays: [play('steam:730', 3, 94, 79, 71, 74, 'cpu', 'The processor was the limit'), play('steam:730', 27, 58, 78, 70, 71, 'cpu', 'The processor was the limit'), play('steam:730', 75, 131, 86, 73, 76, 'cpu', 'The processor was the limit'), play('xbox:h', 20, 83, 74, 72, 97, 'gpu', 'The graphics card was the limit'), play('epic:rl', 30, 47, 66, 64, 58, null, 'Nothing was maxed out'), play('steam:1245620', 50, 122, 72, 74, 98, 'gpu', 'The graphics card was the limit')],
};
module.exports.care = {
  guard: { products: [{ name: 'Windows Defender', on: true, fresh: true }], defender: { on: true, live: true, mode: 'Normal', defsDays: 0, quick: Date.now() - 30 * H, full: null, tamper: true }, firewall: true, threats: [{ name: 'PUA:Win32/InstallCore', level: 4, active: false, handled: true, at: Date.now() - 200 * H, files: ['C:\\Users\\Owl\\Downloads\\free-cursor-pack.exe'] }], uac: true, smartscreen: true, secureBoot: false, remoteDesktop: true, guest: false, exclusions: null, proxy: false, updateDays: 9 },
  startup: { items: [{ name: 'Discord', file: 'C:\\Users\\Owl\\AppData\\Local\\Discord\\Update.exe', there: true, maker: 'Discord Inc.', why: [] }, { name: 'Steam', file: 'C:\\Program Files (x86)\\Steam\\steam.exe', there: true, maker: 'Valve Corp.', why: [] }, { name: 'RGB Helper', file: 'C:\\Tools\\rgbhelper.exe', there: true, maker: null, why: ['unsigned'] }] },
  boost: { card: true, name: 'NVIDIA GeForce RTX 3060', admin: true, clock: true, power: true, watts: 187, mhz: 75, maxWatts: 212 },
};
const P = (store, id, name, state, game, device, seen) => ({ key: `${store}:${id}`, store, name, state, game: game || null, device: device || null, seen: seen || null, pic: null });
module.exports.friends = [P('steam', '11', 'PixelPaladin', 'playing', 'Counter-Strike 2', 'PC or Steam Deck'), P('xbox', '2222222222', 'PaladinPix', 'offline'), P('xbox', '3333333333', 'MoonRanger7', 'playing', 'Halo Infinite', 'Xbox Series X|S'), P('steam', '12', 'Tacocat', 'playing', 'Hades', 'PC or Steam Deck'), P('steam', '13', 'quietstorm', 'online', null, 'PC or Steam Deck'), P('xbox', '4444444444', 'Big Al 88', 'online', null, 'Phone'), P('steam', '14', 'Mira', 'offline', null, null, '3 hrs, 5 mins ago'), P('steam', '15', 'sgt_waffles', 'offline', null, null, '2 days ago'), { ...P('PlayStation', 'x', 'Dre_K', 'none'), mine: true }];
