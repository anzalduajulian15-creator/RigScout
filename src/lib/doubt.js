// Wingman's honesty. Codes and launch options are looked up and never guessed, and he says so when an answer may not be the right one.
const C = require('./codes'), FLAGS = require('../data/flags'), { slug } = require('./rank');
// How close a question is to the answer he picked. Of answers below this line, about half were wrong in tests with questions he had never seen. Above it, one in ten.
const LINE = .9;
const BLUE = /\b(blue ?screen\w*|bsods?|stop ?codes?|stop ?errors?|bug ?checks?|minidumps?|crash\w*|restart(s|ed|ing))\b/, LINUX = /\b(linux|ubuntu|mint|fedora|arch|bazzite|cachyos|nobara|steam ?os|steam ?deck|proton\w*|wine|lutris|heroic|gamescope|mangohud|gamemoderun)\b/, BIOS = /\b(bios|uefi)\b/;
// Who made the code decides who can explain it.
const MAKERS = [[/\bps ?[45]\b|playstation|\bpsn\b/, 'PlayStation'], [/\bxbox\b|game ?pass/, 'Xbox'], [/fortnite|epic games/, 'Epic Games'], [/valorant|riot|league of legends|\blol\b/, 'Riot Games'], [/roblox/, 'Roblox'], [/minecraft/, 'Minecraft'], [/battle ?\.?net|blizzard|overwatch|diablo|world of warcraft|\bwow\b/, 'Blizzard'], [/call of duty|warzone|\bcod\b/, 'Call of Duty'], [/\bea\b|ea app|battlefield|apex/, 'EA'], [/ubisoft|uplay|rainbow six/, 'Ubisoft'], [/rockstar|\bgta\b|red dead/, 'Rockstar'], [/destiny/, 'Bungie'], [/discord/, 'Discord'], [/nintendo|\bswitch\b/, 'Nintendo'], [/\bsteam\b/, 'Steam']];
const maker = (t) => (MAKERS.find(([re]) => re.test(t)) || [])[1] || null;
// Names of parts look like codes and are not: RTX-4070, DDR5-6000, PS5-1000.
const PART = /^(rtx|gtx|gt|rx|arc|ddr|lpddr|usb|pci|pcie|hdmi|dp|wd|sn|ps|cs|cl|am|lga|nvme|ssd|hdd|kb)-/i;

// The code or option inside a sentence. { kind, token, ... } or null.
function spot(text) {
  const raw = String(text || '').slice(0, 400), t = raw.toLowerCase();
  const env = [...new Set((raw.match(/\b(?:PROTON|DXVK|VKD3D|WINE|MANGOHUD|RADV|MESA|WINEDLL|STEAM_COMPAT|SteamDeck|__GL|LD)_?[A-Z0-9_]{2,}\b/gi) || []).map((x) => x.toUpperCase()).filter((x) => x.includes('_')))]; if (env.length) return { kind: 'env', token: env[0], all: env.slice(0, 4) };
  if (/\bgamescope\b/.test(t) && !/\b(crash\w*|won'?t|doesn'?t|not working|black)\b/.test(t)) return { kind: 'scope', token: 'gamescope', letters: [...new Set([...raw.matchAll(/(?:^|\s)-([A-Za-z])\b/g)].map((m) => m[1]))].slice(0, 6) };
  const ctx = BLUE.test(t); let m = /\b0x([0-9a-f]{1,16})\b/i.exec(raw) || /\b([89c][0-9a-f]{7})\b/i.exec(raw);
  if (m) { const hex = '0x' + m[1], n = Number(BigInt(hex) & 0xffffffffn), l = C.lookup(hex); return { kind: 'hex', token: hex.toLowerCase(), n, ctx: ctx || n < 0x20002, found: n < 0x20002 || ctx ? l.find((x) => x.kind === 'Blue screen') || l[0] || null : l[0] || null }; }
  const named = C.stopNamed(raw, ctx); if (named) return { kind: 'hex', token: named.id.toLowerCase(), ctx: true, found: named };
  m = /\b([A-Z]{2,3}-\d{3,6}(?:-\d{1,2})?)\b/i.exec(raw); if (m && !PART.test(m[1]) && /\b(error|code|err|fail\w*|problem|says?|shows?|get(ting)?)\b/.test(t)) return { kind: 'maker', token: m[1].toUpperCase(), who: maker(t) };
  m = /\b(?:error|err|fehler)(?: ?code)?\s*[:#]?\s*-?(\d{1,6})\b|\bcode\s*[:#]?\s*-?(\d{1,6})\b/i.exec(raw); if (!m) return null; const num = m[1] || m[2], who = maker(t); if (who) return { kind: 'maker', token: num, who };
  const l = C.lookup(`${/\bcode/i.test(m[0]) ? 'code' : 'error'} ${num}`); return { kind: 'num', token: num, found: l[0] || null };
}
// An answer that names this very code knows more than a list does.
const inside = (KNOW, s) => { if (!['hex', 'num', 'maker'].includes(s.kind)) return null; const re = s.kind === 'hex' ? new RegExp('\\b' + s.token.replace(/^0x0*/, '(0x)?0*') + '\\b', 'i') : /-/.test(s.token) ? new RegExp(s.token, 'i') : new RegExp(`\\b(code|error|van|err)\\s*:?#?-?${s.token}\\b`, 'i'); return Object.keys(KNOW).find((id) => KNOW[id].q.some((q) => re.test(q))) || null; };

// The one safe thing to do before trusting an answer he is not sure about.
function first(text, o = {}) {
  const t = String(text || '').toLowerCase();
  if (BIOS.test(t) || o.bios) return `Before you change anything in the BIOS, take a photo of the page with your phone, and change one thing at a time. If the PC does not start afterwards, clear the BIOS and it is as it was.${o.board ? ` Yours is the ${o.board}, and its manual on the maker's site explains every setting.` : ''}`;
  if (LINUX.test(t)) return 'I know Windows far better than Linux, so check this one twice. The site ProtonDB shows what other players did for each game.';
  if (o.broken) return 'Check this first: restart the PC once and try again. If it still happens, tell me the exact words on the screen, and I can be more certain.';
  if (/\b(buy|buying|worth|price|cost|cheap|deal|upgrade|upgrading|spend)\b/.test(t)) return 'Before you spend money, tell me the exact part or game you mean, and I will check it against this PC.';
  return 'If that is not what you meant, say it in other words, or press Look it up online.';
}
const SAID = 'I am not fully sure I understood you. This is the closest thing I know.', DOWN = 'You told me this answer did not help last time, so take it with care.';
const CONSOLE = /PlayStation|Nintendo/;
module.exports = { CONSOLE, LINE, SAID, DOWN, spot, inside, first, maker, FLAGS, LINUX };
