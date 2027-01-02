// Anti-cheats: which ones are here, which games use them, and what RigWingman should leave alone meanwhile. It never looks inside one or tries to get around it.
const KINDS = {
  vanguard: { name: 'Riot Vanguard', games: 'VALORANT and League of Legends' }, faceit: { name: 'FACEIT Anti-Cheat', games: 'Counter-Strike on FACEIT' },
  javelin: { name: 'EA Javelin', games: 'Battlefield, EA SPORTS FC and Madden' }, eac: { name: 'Easy Anti-Cheat', games: 'Fortnite, Apex Legends, Rust and many more' },
  battleye: { name: 'BattlEye', games: 'PUBG, Rainbow Six Siege, DayZ and more' }, ricochet: { name: 'RICOCHET', games: 'Call of Duty' },
};
// By name for the ones that leave no trace in the game's own folder, and by folder for the rest.
const NAMES = [[/\bvalorant\b|league of legends|teamfight tactics|\b2xko\b/i, 'vanguard'], [/call of duty|\bwarzone\b|modern warfare|black ops/i, 'ricochet'], [/battlefield (6|2042)|ea sports fc|\bmadden nfl\b/i, 'javelin'], [/\bfaceit\b/i, 'faceit']];
const FILES = [[/^easyanticheat(_eos)?$|^start_protected_game\.exe$/i, 'eac'], [/^battleye$/i, 'battleye'], [/^eaanticheat\./i, 'javelin']];
const kindOf = (name, files = []) => { const n = String(name || ''); for (const [re, k] of NAMES) if (re.test(n)) return k; for (const f of [].concat(files || []).slice(0, 4000)) for (const [re, k] of FILES) if (re.test(String(f))) return k; return null; };
function clean(j) { return { here: [...new Set([].concat((j && j.here) || []).map(String))].filter((k) => Object.hasOwn(KINDS, k)), pawn: !!(j && j.pawn), live: !!(j && j.live) }; }
// FACEIT refuses to start while PawnIO is loaded, so that pair is the one clash a person has to solve by hand.
const clash = (s) => !!(s && s.pawn && s.here.includes('faceit'));
module.exports = { KINDS, kindOf, clean, clash };
