// Puts answers in order for one question. Pure sums, shared by the app and the website.
const D = 384;
const low = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, ' ').trim(), slug = (t) => low(t).replace(/['\u2122\u00ae]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Ids that start with ~ are sentences out of the answers. Only Ask Wingman looks at those, because they are about the answer and not the question.
function order(s, q, deep) {
  const best = {}, said = {}; for (let i = 0; i < s.ids.length; i++) { const inside = s.ids[i][0] === '~'; if (inside && !deep) continue; let d = 0, n = 0; for (let j = 0; j < D; j++) { const y = s.v[i * D + j]; d += q[j] * y; n += y * y; } if (inside) { const id = s.ids[i].slice(1); said[id] = Math.max(said[id] || 0, d / Math.sqrt(n)); } else (best[s.ids[i]] ||= []).push(d / Math.sqrt(n)); }
  return Object.entries(best).map(([id, a]) => { a.sort((x, y) => y - x); return [id, Math.max(a[0] * .7 + (a[1] ?? a[0]) * .3, (said[id] || 0) * .97)]; }).sort((a, b) => b[1] - a[1]);
}
// Rare words count for more. "encoder" says more than "card".
const stems = (t) => [...new Set(slug(t).split(' ').filter((w) => w.length > 1).map((w) => (w.length > 4 ? w.replace(/(ing|ers?|ed|es|s)$/, '') : w)))];
// A few answers share words with everyday questions and are wrong without their own topic. "Start faster" is not about memory training unless memory is mentioned.
const ONLY = [
  [/^\?(xmp|memcontext|ocram|loadline|above4g|cstates|pboscalar)$/, /\b(rams?|memory|sticks?|xmp|expo|docp|ddr\d?|mhz|mt\/?s|bios|uefi|am5|pbo|scalar|llc|load.?line|c-?states?|4g|resizable|rebar|overclock\w*|volt\w*|training|timings?)\b/],
  [/^\?mc[a-z0-9]+$/, /\b(minecraft|mine ?craft|mc|java|bedrock|realms?|forge|neoforge|fabric|optifine|sodium|shaders?|mojang|curseforge|modrinth|mod ?packs?|creepers?|servers?|mods?|worlds?)\b/],
  [/^\?(meltedplug|burnsmell|swollen|smokefire|badcord|longcord|warmcord)$/, /\b(melt\w*|burn\w*|brown|smell\w*|smok\w*|fire|flame\w*|swell\w*|swollen|bulg\w*|puff\w*|hot|warm|scorch\w*|char(red)?|plugs?|connectors?|pins?|cables?|cords?|wires?|chargers?|outlets?|strips?|protectors?|extension|battery|batteries|power)\b/],
  // Advice for a brand new PC is no help to someone whose old one went dark.
  [/^\?newnopicture$/, /\b(new|bought|built|build|first|arrived)\b/],
  [/^\?hidefreeze$/, /\b(open\w*|closed|running)\b.*\btask ?manager|\btask ?manager\b.*\b(open\w*|closed|running)\b/],
  [/^\?offnoise$/, /\b(off|shut|sleep\w*|always|all the time|constant\w*|background|idle|sputter\w*|crackl\w*|humm?\w*)\b/],
]; const offTopic = (id, t) => ONLY.some(([a, b]) => a.test(id) && !b.test(t));
// Some words name the thing itself. A question about Bluetooth wants an answer about Bluetooth, however alike another sentence sounds.
const THING = [/\bblue ?tooth\b/, /\bprint(er|ers|ing)?\b/, /\b(passwords?|pin|locked out|sign(ed)? in|log(ged)? ?in)\b/, /\b(wi-?fi|wlan)\b/, /\b(web ?cams?|camera)\b/, /\b(mics?|microphones?)\b/, /\b(head(phones?|sets?)|ear(buds?|phones?)|airpods|speakers?|sound|audio)\b/, /\b(controllers?|game ?pads?|joy ?sticks?|dualsense|dualshock)\b/, /\bkeyboards?\b/, /\b(mouse|mice)\b/, /\b(charg(er|ers|ing|es?)|batter(y|ies))\b/, /\bbitlocker\b/, /\b(external|outside|usb|flash|thumb) ?(hard )?(drives?|disks?|sticks?)\b/, /\bminecraft\b/, /\bvpn\b/, /\bdiscord\b/, /\b(router|modem)\b/, /\b(xbox app|(microsoft|windows) store|game pass)\b/, /\b(one ?drive|cloud)\b/, /\b(ethernet|lan cable)\b/, /\btouch ?pad|trackpad\b/, /\b(hdr)\b/, /\bvirus(es)?|malware|hacked\b/];
const things = (t) => THING.map((re, i) => (re.test(t) ? i : -1)).filter((i) => i >= 0);
// docs: [[id, text], ...]. Give it once, use it for every question.
function wordsOf(docs) { const d = Object.fromEntries(docs.map(([id, t]) => [id, new Set(stems(t))])), n = {}; for (const s of Object.values(d)) for (const w of s) n[w] = (n[w] || 0) + 1; const of = Object.fromEntries(docs.map(([id, t]) => [id, new Set(things(low(t)))])); return { d, n, of, all: docs.length }; }
function byWords(W, ranked, text) {
  const w = stems(text).map((x) => [x, W.n[x] ? Math.log(1 + W.all / W.n[x]) : 3]), sum = w.reduce((a, [, v]) => a + v, 0) || 1;
  const t = low(text), about = things(t), miss = (id) => (about.length && W.of && W.of[id] ? Math.min(.1, .06 * about.filter((i) => !W.of[id].has(i)).length) : 0); return ranked.map(([id, v]) => [id, (offTopic(id, t) ? v - .15 : v) - miss(id)]).map(([id, v]) => [id, W.d[id] ? v + .1 * w.reduce((a, [x, k]) => a + (W.d[id].has(x) ? k : 0), 0) / sum : v]).sort((a, b) => b[1] - a[1]);
}
module.exports = { order, stems, wordsOf, byWords, low, slug };
