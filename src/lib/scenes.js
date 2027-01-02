'use strict';
// RigWingman's own backgrounds, and which drawn cover suits a game that has no picture of its own.
(function (root) {
  const SCENES = { skyline: 'Neon city', aurora: 'Northern lights', sunset: 'Retro sunset', tide: 'Calm sea', orbit: 'Ringed planet', circuit: 'Circuit board', forest: 'Firefly forest', dunes: 'Twin moons', arena: 'Main stage', castle: 'Old castle', hive: 'Honeycomb', storm: 'Thunderstorm',
    reef: 'Coral reef', candy: 'Candy hills', dino: 'Dinosaur valley', balloons: 'Balloon day', blocks: 'Block world', rocket: 'Lift off', snow: 'Snow village', sakura: 'Cherry blossom', koi: 'Koi pond', autumn: 'Autumn walk', vapor: 'Dream grid', carbon: 'Carbon stripe', rain: 'Rainy window', volcano: 'Volcano', nebula: 'Nebula', arcade: 'Arcade night', racetrack: 'Race day', lanterns: 'Lantern lake', topo: 'Contour map', jungle: 'Lost temple',
    lighthouse: 'Lighthouse', wheat: 'Golden field', metro: 'Last train', desertroad: 'Desert road', bamboo: 'Bamboo path', penguins: 'Penguin party', trainset: 'Mountain train', cabin: 'Lake cabin',
    candlelit: 'Candle library', submarine: 'Deep submarine', skyisland: 'Sky islands', crystal: 'Crystal cave', galleon: 'Ghost galleon', clockwork: 'Clockwork', dragonlair: 'Dragon lair', mechbay: 'Mech bay',
    firstlight: 'First light', valentine: 'Heart to heart', clover: 'Lucky clover', aprilrain: 'April rain', picnic: 'Picnic day', festival: 'Festival', bonfire: 'Beach bonfire', poolday: 'Pool day', classnight: 'Back to class', pumpkins: 'Pumpkin patch', harvest: 'Harvest', giftnight: 'Gift night',
    aurorahall: 'Hall of ice', bloomgate: 'Blossom gate', tidecity: 'Sunken city', emberforge: 'Ember forge' };
  // Bought with coins, or won by finishing all three goals of a month.
  const PRIZE = Object.fromEntries(['candlelit', 'submarine', 'skyisland', 'crystal', 'galleon', 'clockwork', 'dragonlair', 'mechbay'].map((x) => [x, 'shop'])), MONTH = ['firstlight', 'valentine', 'clover', 'aprilrain', 'picnic', 'festival', 'bonfire', 'poolday', 'classnight', 'pumpkins', 'harvest', 'giftnight']; MONTH.forEach((x, i) => { PRIZE[x] = i; }); ['aurorahall', 'bloomgate', 'tidecity', 'emberforge'].forEach((x, i) => { PRIZE[x] = 'season' + i; });
  // For adults, and only on your own PC. They are never offered as a profile scene, because players of 13 can see profiles.
  const NIGHT = { neonbar: 'Neon bar', casino: 'High stakes', noir: 'Noir alley', cathedral: 'Vampire cathedral', skulls: 'Throne of skulls', bloodmoon: 'Blood moon', graveyard: 'Graveyard shift', hellgate: 'Hell gate', whiskey: 'Whiskey and smoke', wasteland: 'Wasteland', roses: 'Roses and steel', cyber: 'Red light rain' };
  // Most are free. These are earned on the way up.
  const LEVEL = { koi: 3, carbon: 5, racetrack: 8, lanterns: 11, vapor: 14, arcade: 18, volcano: 22, jungle: 27, topo: 33, nebula: 40, cathedral: 6, bloodmoon: 10, roses: 15, skulls: 21, hellgate: 28, cyber: 35 };
  const KIDS = ['wheat', 'penguins', 'trainset', 'lighthouse', 'reef', 'candy', 'dino', 'balloons', 'blocks', 'rocket', 'snow'], levelOf = (id) => LEVEL[id] || 1;
  // With "A different one for each section", every part of the menu keeps its own scene.
  const MIX = { play: 'sunset', talk: 'skyline', pc: 'circuit', gear: 'hive', perf: 'storm', safe: 'castle', online: 'orbit', shop: 'dunes', set: 'aurora', learn: 'lighthouse' };
  const VEIL = ['light', 'medium', 'strong'];
  const KINDS = [
    ['cards', /hearthstone|runeterra|\bcards?\b|\bdeck|gwent|marvel snap|magic: the|mtg|yu-?gi-?oh|master duel|poker|balatro|slay the/i],
    ['arena', /league of legends|teamfight|\bdota|smite|heroes of the storm|\bmoba\b|arena|pok[eé]mon unite|starcraft|age of|total war|command & conquer|civilization/i],
    ['blocks', /minecraft|roblox|terraria|lego|craft|build|factorio|satisfactory|sims|city|cities|farm|valley|animal|tycoon|simulator/i],
    ['race', /forza|gran turismo|need for speed|\bf1\b|racing|racer|\brally|kart|rocket league|dirt\b|drift|assetto|trackmania|truck/i],
    ['sport', /\bfc ?\d\d|fifa|nba|nfl|madden|nhl|mlb|\bpga|football|soccer|golf|tennis|skate|wwe|2k\d\d|ufc/i],
    ['fight', /2xko|street fighter|tekken|mortal kombat|guilty gear|brawl|smash|fight|multiversus|dragon ball|naruto/i],
    ['fear', /resident evil|dead by|silent hill|horror|phasmophobia|zombie|\bdying|dead space|outlast|amnesia|alien|lethal|sons of the forest|the forest|rust|dayz|tarkov/i],
    ['space', /star wars|starfield|no man|elite dangerous|destiny|halo|mass effect|space|galax|stellaris|\bstar\b|kerbal|helldivers|warframe/i],
    ['shooter', /valorant|counter-?strike|\bcs ?2|call of duty|warzone|overwatch|apex|fortnite|pubg|battlefield|rainbow six|the finals|xdefiant|marvel rivals|gun|shoot|sniper|gta|grand theft|cyberpunk|watch dogs/i],
    ['quest', /./],
  ];
  const kindOf = (name) => (KINDS.find(([, r]) => r.test(String(name || ''))) || ['quest'])[0];
  // The wide picture behind a game's page, when the game has none.
  const WIDE = { cards: 'castle', arena: 'arena', blocks: 'forest', race: 'sunset', sport: 'arena', fight: 'dunes', fear: 'storm', space: 'orbit', shooter: 'skyline', quest: 'castle' };
  const TAGS = { chill: 'Plays to relax', ranked: 'Ranked player', coop: 'Co-op fan', solo: 'Solo player', hunter: 'Achievement hunter', speed: 'Speedrunner', streamer: 'Streamer', builder: 'Builds PCs', retro: 'Retro games', nightowl: 'Night owl', early: 'Early bird', weekend: 'Weekends only', mic: 'Mic on', nomic: 'Text only', newfriends: 'Looking for teammates', helper: 'Happy to help', shooters: 'Shooters', rpg: 'RPGs', strategy: 'Strategy', racing: 'Racing', sports: 'Sports', horror: 'Horror', cozy: 'Cozy games', indie: 'Indie games', fighting: 'Fighting games', survival: 'Survival', mmo: 'MMOs', vr: 'VR' };
  // Backgrounds people design themselves: three colors, a pattern, and how busy it is. Only these values are kept, never a file.
  const PATTERNS = { plain: 'Plain fade', waves: 'Waves', rays: 'Rays', stars: 'Stars', bubbles: 'Bubbles', grid: 'Grid', hills: 'Hills', hex: 'Hexagons', stripes: 'Stripes', confetti: 'Confetti' }, HEX = /^#[0-9a-f]{6}$/i, MADE = { a: '#2a1a6b', b: '#e0558a', c: '#ffe14d', pattern: 'waves', much: 5, turn: 20, seed: 7 };
  const madeTidy = (m) => { m = m || {}; const n = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d); return { a: HEX.test(m.a) ? m.a : MADE.a, b: HEX.test(m.b) ? m.b : MADE.b, c: HEX.test(m.c) ? m.c : MADE.c, pattern: Object.hasOwn(PATTERNS, m.pattern) ? m.pattern : MADE.pattern, much: n(m.much, 1, 10, 5), turn: n(m.turn, 0, 180, 20), seed: n(m.seed, 1, 9999, 7) }; };
  function made(m) {
    m = madeTidy(m); const W = 1920, H = 1080; let s = m.seed * 7919 % 2147483647 || 1; const R = () => { s = s * 16807 % 2147483647; return s / 2147483647; }, r = (a, b) => a + R() * (b - a), f = (v) => Math.round(v), k = m.much, t = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join(''); let o = '';
    if (m.pattern === 'waves') o = t(3 + Math.ceil(k / 2), (i) => { const y = H * (.3 + i * .6 / (3 + k / 2)), a = 30 + k * 9, l = 900 - i * 70; let d = `M0 ${H}V${f(y)}`; for (let x = 0; x < W; x += l) d += `q${f(l / 4)} ${-a} ${f(l / 2)} 0t${f(l / 2)} 0`; return `<path d="${d}V${H}Z" fill="${m.c}" opacity="${(.1 + i * .05).toFixed(2)}"/>`; });
    if (m.pattern === 'rays') o = `<g transform="translate(${f(r(500, 1400))} ${f(r(200, 620))})">${t(6 + k * 3, (i) => `<path d="M0 0L2600 ${f(-1500 / (6 + k * 3))}V${f(1500 / (6 + k * 3))}Z" fill="${m.c}" opacity=".16" transform="rotate(${(i * 360 / (6 + k * 3)).toFixed(1)})"/>`)}</g>`;
    if (m.pattern === 'stars') o = t(k * 40, () => `<circle cx="${f(r(0, W))}" cy="${f(r(0, H))}" r="${r(.8, 3.6).toFixed(1)}" fill="${R() < .25 ? m.c : '#fff'}" opacity="${r(.3, 1).toFixed(2)}"/>`);
    if (m.pattern === 'bubbles') o = t(k * 9, () => `<circle cx="${f(r(0, W))}" cy="${f(r(0, H))}" r="${f(r(20, 150))}" fill="${m.c}" opacity="${r(.06, .3).toFixed(2)}"/>`);
    if (m.pattern === 'grid') { const q = f(260 - k * 20), h = H * .55; o = t(41, (i) => `<path d="M960 ${f(h)}L${f((i - 20) * q + 960)} ${H}" stroke="${m.c}" stroke-width="3" opacity=".55"/>`) + t(5 + k, (i) => { const y = h + (H - h) * ((i + 1) / (5 + k)) ** 2; return `<path d="M0 ${f(y)}H${W}" stroke="${m.c}" stroke-width="3" opacity=".55"/>`; }) + `<circle cx="960" cy="${f(h - 190)}" r="170" fill="${m.c}" opacity=".85"/>`; }
    if (m.pattern === 'hills') o = t(4, (i) => { let d = `M0 ${H}`; for (let x = 0; x <= W + 120; x += 120 - k * 6) d += `L${f(x)} ${f(H * (.45 + i * .14) + r(-14, 14) * k)}`; return `<path d="${d}L${W + 120} ${H}Z" fill="${i % 2 ? m.a : m.c}" opacity="${(.28 + i * .14).toFixed(2)}"/>`; });
    if (m.pattern === 'hex') { const q = 130 - k * 8; for (let a = -1; a < W / (q * 1.5) + 1; a++) for (let b = -1; b < H / (q * 1.73) + 1; b++) { const x = a * q * 1.5, y = (b + (a % 2 ? .5 : 0)) * q * 1.73; o += `<path d="M${t(6, (i) => `${i ? 'L' : ''}${f(x + q * .93 * Math.cos(i * 1.0472))} ${f(y + q * .93 * Math.sin(i * 1.0472))}`)}Z" fill="${m.c}" opacity="${(R() < .2 ? r(.2, .5) : r(.02, .12)).toFixed(2)}"/>`; } }
    if (m.pattern === 'stripes') o = `<g transform="rotate(${m.turn} 960 540)">${t(4 + k * 2, (i) => `<rect x="${f(-700 + i * 3300 / (4 + k * 2))}" y="-900" width="${f(1650 / (4 + k * 2))}" height="2900" fill="${m.c}" opacity=".16"/>`)}</g>`;
    if (m.pattern === 'confetti') o = t(k * 22, () => { const x = f(r(0, W)), y = f(r(0, H)); return `<rect x="${x}" y="${y}" width="${f(r(14, 34))}" height="${f(r(8, 18))}" rx="3" fill="${[m.c, '#fff', m.b][f(r(0, 2))]}" opacity="${r(.35, .9).toFixed(2)}" transform="rotate(${f(r(0, 180))} ${x} ${y})"/>`; });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" gradientTransform="rotate(${m.turn} .5 .5)"><stop offset="0" stop-color="${m.a}"/><stop offset="1" stop-color="${m.b}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${o}</svg>`;
  }
  const api = { PATTERNS, MADE, madeTidy, made, PRIZE, MONTH, NIGHT, LEVEL, KIDS, levelOf, SCENES, MIX, VEIL, kindOf, WIDE, TAGS, KINDS: KINDS.map((k) => k[0]) };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Scenes = api;
})(typeof window === 'object' ? window : globalThis);
