// The fixer. It understands a problem in plain words, looks at the scan of this PC, and puts the fixes that fit it in order.
// It uses no internet and no cloud AI. It can only start repairs from the fixed list in repair.js.
const HOW = require('../data/how'), LIST = require('../data/problems').map((p) => ({ ...p, fixes: p.fixes.map((f) => (HOW[f.title] ? { ...f, steps: HOW[f.title] } : f)) })), { PART_OF } = { PART_OF: { gpu: 'Graphics card', cpu: 'Processor', ram: 'Memory', disk: 'Storage', cool: 'Cooling', psu: 'Power', board: 'Motherboard', win: 'Windows', safe: 'Safety', snd: 'Sound', net: 'Internet', dev: 'Things you plug in' } };
const plain = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set('a an the my is are was it its i im me to of in on at and or so but for with when while this that have has had do does did be been am you your we they he she very really just please help fix keeps keep get gets got can will would every time all some after before from if then than too also now not no cant wont dont isnt doesnt'.split(' '));
const SAME = { computer: 'pc', desktop: 'pc', laptop: 'pc', machine: 'pc', monitor: 'screen', display: 'screen', headset: 'headphones', earphones: 'headphones', headphone: 'headphones', speakers: 'sound', speaker: 'sound', audio: 'sound', noise: 'loud', noisy: 'loud', temps: 'hot', temperature: 'hot', overheats: 'hot', overheat: 'hot', overheating: 'hot', heating: 'hot', heat: 'hot', wi: 'wifi', fi: 'wifi', internet: 'internet', net: 'internet', network: 'internet', bsod: 'bluescreen', crashed: 'crash', crashing: 'crash', crashes: 'crash', freezes: 'freeze', freezing: 'freeze', frozen: 'freeze', froze: 'freeze', hangs: 'freeze', stutters: 'stutter', stuttering: 'stutter', stuttery: 'stutter', lagging: 'lag', lags: 'lag', laggy: 'lag', slower: 'slow', slowly: 'slow', sluggish: 'slow', restarts: 'restart', restarting: 'restart', reboots: 'restart', reboot: 'restart', fans: 'fan', games: 'game', gaming: 'game', updates: 'update', updating: 'update', printers: 'printer', print: 'printer', printing: 'printer', mic: 'microphone', webcam: 'camera', gamepad: 'controller', joystick: 'controller', ssd: 'drive', hdd: 'drive', disk: 'drive', storage: 'drive', memory: 'ram', processor: 'cpu', password: 'pin', malware: 'virus', hacked: 'virus', trojan: 'virus', frames: 'fps', framerate: 'fps', keys: 'keyboard', mice: 'mouse', charging: 'charge', charger: 'charge' };
const near = (a, b) => { if (a === b) return 1; if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return 0; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)) ? .8 : 0; };
const one = (w) => (w.length > 4 && /[^su]s$/.test(w) ? w.slice(0, -1) : w), base = (w) => SAME[w] || SAME[one(w)] || one(w), cut = (t) => plain(t).replace(/\bwi fi\b/g, 'wifi').replace(/\bblue screens?\b/g, 'bluescreen').split(' ').filter((w) => w && !STOP.has(w));
// Every word it knows. A misspelled word is read as the closest one.
const KNOWN = new Set([...Object.keys(SAME), ...LIST.flatMap((p) => [p.name, ...p.say.split('|')].flatMap(cut))]), known = [...KNOWN];
const spell = (w) => (KNOWN.has(w) || KNOWN.has(one(w)) || w.length < 5 ? w : known.find((k) => near(w, k)) || w), words = (t) => cut(t).map((w) => base(w)), heard = (t) => cut(t).map((w) => base(spell(w)));
const IDX = LIST.map((p) => ({ p, say: [p.name, ...p.say.split('|')].map((t) => ({ raw: plain(t), w: [...new Set(words(t))] })) })), COUNT = {}; for (const x of IDX) for (const w of new Set(x.say.flatMap((s) => s.w))) COUNT[w] = (COUNT[w] || 0) + 1;
const weight = (w) => 1 / (COUNT[w] || 1);

// Which problems do these words describe? Best first. Spelling mistakes are fine.
function match(text, laptop) {
  const raw = ' ' + plain(text).slice(0, 400) + ' ', w = [...new Set(heard(String(text).slice(0, 400)))]; if (!w.length) return [];
  return IDX.filter(({ p }) => p.only !== 'laptop' || laptop).map(({ p, say }) => {
    let best = 0, sum = 0; for (const s of say) { if (!s.w.length) continue; let hit = 0, all = 0; for (const x of s.w) { const k = weight(x); all += k; hit += k * Math.max(0, ...w.map((y) => near(x, y))); } const part = hit / all; best = Math.max(best, part * part * (.6 + .25 * Math.min(4, s.w.length)) * Math.min(1, .45 + all) + (raw.includes(` ${s.raw} `) && s.raw.length > 3 ? .5 + s.raw.length / 40 : 0)); sum += part > .6 ? part * .06 : 0; }
    return { id: p.id, name: p.name, part: PART_OF[p.part], score: best + Math.min(.3, sum) };
  }).filter((x) => x.score > .34).sort((a, b) => b.score - a.score).slice(0, 5);
}
const shortName = (n) => String(n || '').replace(/\(R\)|\(TM\)|NVIDIA |AMD |Intel |GeForce |Radeon |\d+-Core Processor|Processor|CPU|@.*$/gi, ' ').replace(/ {2,}/g, ' ').trim();
// What the scan says that matters here.
function facts(rig, live, health, online) {
  const ids = new Set(health.issues.map((i) => i.id)), boot = rig.bootDisk || null;
  return { has: (i) => ids.has(i), laptop: !!rig.system.laptop, uptime: rig.system.uptimeHours || 0, hdd: rig.disks.some((d) => /hdd/i.test(d.media)), hddBoot: !!(boot && /hdd/i.test(boot.media)), drives: rig.volumes.length, online, live };
}
// Three ideas from older AIs: say why (MYCIN), ask the one question that tells the causes apart (the first Windows
// troubleshooters), and try first what worked last time (case-based reasoning). What worked is kept on this PC only.
function answer(id, { rig, live, health, online, tips, repairs, said, worked }) {
  const p = LIST.find((x) => x.id === id); if (!p) throw new Error('Unknown problem'); const c = facts(rig, live, health, online);
  const found = health.issues.filter((i) => p.look.includes(i.id)), fine = [];
  if (p.look.some((x) => /hot$/.test(x)) && !found.some((i) => /hot$/.test(i.id)) && live && (live.cpuTemp != null || live.gpuTemp != null)) fine.push(`Temperatures are fine${live.cpuTemp != null ? `: processor ${Math.round(live.cpuTemp)}\u00b0C` : ''}${live.gpuTemp != null ? `${live.cpuTemp != null ? ', ' : ': '}graphics card ${Math.round(live.gpuTemp)}\u00b0C` : ''}.`);
  if (p.look.some((x) => /^disk-(fail|warn|err)/.test(x)) && !found.some((i) => /^disk-(fail|warn|err)/.test(i.id)) && rig.disks.length) fine.push(`${rig.disks.length > 1 ? 'Your drives report' : 'Your drive reports'} no fault.`);
  if (p.look.includes('hw-errors') && rig.events && rig.events.hardware === 0) fine.push('Windows logged no hardware errors this month.');
  if (p.look.includes('ram-low') && !c.has('ram-low') && !c.has('ram-full') && rig.ram.totalGB) fine.push(`${rig.ram.totalGB} GB of memory is enough.`);
  const list = p.fixes.filter((f) => !f.when || f.when(c)).map((f, n) => ({ title: f.title, steps: f.steps, act: f.act || [], run: f.run && repairs[f.run] ? { id: f.run, name: repairs[f.run].name, time: repairs[f.run].time, admin: !!repairs[f.run].admin, back: repairs[f.run].back || null, about: repairs[f.run].about } : null, why: !!f.net2, reason: null, needsNet: !!f.net || !!(f.run && repairs[f.run] && repairs[f.run].offline === false), at: f.top && f.top(c) ? -10 + n : n, top: !!(f.top && f.top(c) && f.say) && f.say(c) }));
  const pick = p.ask && p.ask[1].find(([l]) => l === said), before = worked && worked[id];
  for (const f of list) { if (f.top) f.reason = f.top; if (pick && f.title === pick[1]) { f.at = -50; f.reason = `You said: ${pick[0].toLowerCase()}.`; } if (before && before[f.title]) { f.at -= 20; f.reason = f.reason || 'This worked on your PC before.'; } delete f.top; }
  // Without internet, what needs it goes to the end and says so.
  for (const f of list) if (online === false && f.needsNet) f.at += 100;
  list.sort((a, b) => a.at - b.at);
  const extra = ((tips && tips[id]) || []).map((x) => ({ title: x.title, steps: x.steps, act: [], run: null, fresh: x.date }));
  return { id, name: p.name, part: PART_OF[p.part], spare: p.part2 || null, pc: [shortName(rig.cpu.name), rig.gpu && shortName(rig.gpu.name), `${rig.ram.totalGB} GB${rig.ram.kind ? ' ' + rig.ram.kind : ''}`].filter(Boolean).join(', '), laptop: c.laptop, online, found, fine, ask: p.ask ? { text: p.ask[0], options: p.ask[1].filter(([, t]) => list.some((f) => f.title === t)).map(([l]) => l), said: pick ? pick[0] : null } : null, fixes: [...extra, ...list].map(({ at, ...x }) => x) };
}
// Newer advice from docs/fixes.json. It is plain text, and it can never start anything on the PC.
function tips(j) {
  const out = {}, clean = (t, n) => String(t).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>]/g, ' ').trim().slice(0, n); if (!j || typeof j !== 'object' || Array.isArray(j)) return out;
  for (const [id, l] of Object.entries(j).slice(0, 80)) { if (!LIST.some((p) => p.id === id) || !Array.isArray(l)) continue; const a = l.slice(0, 3).filter((x) => x && typeof x.title === 'string' && Array.isArray(x.steps) && /^\d{4}-\d\d-\d\d$/.test(x.date)).map((x) => ({ title: clean(x.title, 80), date: x.date, steps: x.steps.slice(0, 6).filter((s) => typeof s === 'string').map((s) => clean(s, 240)) })).filter((x) => x.title && x.steps.length); if (a.length) out[id] = a; }
  return out;
}
const all = (laptop) => Object.entries(PART_OF).map(([k, name]) => ({ part: name, list: LIST.filter((p) => p.part === k && (p.only !== 'laptop' || laptop)).map((p) => ({ id: p.id, name: p.name })) })).filter((g) => g.list.length);
module.exports = { match, answer, tips, all, LIST, PART_OF };
