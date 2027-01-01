'use strict';
// RigWingman's own backgrounds, and which drawn cover suits a game that has no picture of its own.
(function (root) {
  const SCENES = { skyline: 'Neon city', aurora: 'Northern lights', sunset: 'Retro sunset', tide: 'Calm sea', orbit: 'Ringed planet', circuit: 'Circuit board', forest: 'Firefly forest', dunes: 'Twin moons', arena: 'Main stage', castle: 'Old castle', hive: 'Honeycomb', storm: 'Thunderstorm',
    reef: 'Coral reef', candy: 'Candy hills', dino: 'Dinosaur valley', balloons: 'Balloon day', blocks: 'Block world', rocket: 'Lift off', snow: 'Snow village', sakura: 'Cherry blossom', koi: 'Koi pond', autumn: 'Autumn walk', vapor: 'Dream grid', carbon: 'Carbon stripe', rain: 'Rainy window', volcano: 'Volcano', nebula: 'Nebula', arcade: 'Arcade night', racetrack: 'Race day', lanterns: 'Lantern lake', topo: 'Contour map', jungle: 'Lost temple' };
  // For adults, and only on your own PC. They are never offered as a profile scene, because players of 13 can see profiles.
  const NIGHT = { neonbar: 'Neon bar', casino: 'High stakes', noir: 'Noir alley', cathedral: 'Vampire cathedral', skulls: 'Throne of skulls', bloodmoon: 'Blood moon', graveyard: 'Graveyard shift', hellgate: 'Hell gate', whiskey: 'Whiskey and smoke', wasteland: 'Wasteland', roses: 'Roses and steel', cyber: 'Red light rain' };
  // Most are free. These are earned on the way up.
  const LEVEL = { koi: 3, carbon: 5, racetrack: 8, lanterns: 11, vapor: 14, arcade: 18, volcano: 22, jungle: 27, topo: 33, nebula: 40, cathedral: 6, bloodmoon: 10, roses: 15, skulls: 21, hellgate: 28, cyber: 35 };
  const KIDS = ['reef', 'candy', 'dino', 'balloons', 'blocks', 'rocket', 'snow'], levelOf = (id) => LEVEL[id] || 1;
  // With "A different one for each section", every part of the menu keeps its own scene.
  const MIX = { play: 'sunset', talk: 'skyline', pc: 'circuit', gear: 'hive', perf: 'storm', safe: 'castle', online: 'orbit', shop: 'dunes', set: 'aurora' };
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
  const api = { NIGHT, LEVEL, KIDS, levelOf, SCENES, MIX, VEIL, kindOf, WIDE, TAGS, KINDS: KINDS.map((k) => k[0]) };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Scenes = api;
})(typeof window === 'object' ? window : globalThis);
