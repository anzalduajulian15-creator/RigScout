// One honest answer for every part inside the PC: keep it, fix it for free, or buy, with the reason.
const { tempLevel } = require('./analyze'), { cpuCap, RES } = require('./match'), { CPU_SHOP } = require('../data/cpus');
// Typical US street prices, December 2026. Sources are in THIRD-PARTY.md. Memory is at record highs, so waiting is often the best advice.
const WHEN = 'December 2026', USD = { ssd1: 185, ssd2: 306, ddr5x32: 400 };
// Smallest power supply the card makers recommend for a whole gaming PC.
const WATTS = [[/^rtx 5090/, 1000], [/^rtx (4090|3090 ti)/, 850], [/^rtx (5080|3090)/, 850], [/^rtx (4080|3080|5070 ti)/, 750], [/^rtx (4070 ti)/, 700], [/^rtx (5070|4070|3070|2080)/, 650], [/^rtx (5060 ti|3060 ti|2070)/, 600], [/^rtx (5060|5050|4060|3060|2060)/, 550], [/^rtx 3050/, 550], [/^gtx (1080 ti|980 ti)/, 600], [/^gtx (1080|1070|980|970)/, 500], [/^gtx (1660|1650|1060|960)/, 450], [/^gtx/, 350],
  [/^rx (7900 xtx|6950|6900)/, 850], [/^rx (9070 xt|7900|6800 xt)/, 750], [/^rx (7800|7700)/, 700], [/^rx (9070|6800|6700|5700)/, 650], [/^rx (9060|7600|6650|6600|580|590|vega)/, 550], [/^rx/, 500], [/^arc (b580|a770|a750)/, 650], [/^arc/, 500]];
const wattsFor = (g) => (!g || g.integrated ? 400 : (WATTS.find(([r]) => r.test(g.key)) || [0, 550])[1]);
const word = { keep: 'Keep it', free: 'Free fix', buy: 'Worth buying', soon: 'Replace soon', wait: 'Wait', ask: 'Tell RigWingman', fixed: 'Built in' };
const usual = [450, 550, 650, 750, 850, 1000, 1200];
function everyPart(s, live, res, up, own = {}, hot = {}) {
  const out = [], add = (id, name, have, state, why, more = {}) => out.push({ id, name, have, state, word: word[state], why, buy: [], ...more });
  const lap = !!s.system.laptop, g = s.gpu && s.gpu.match, c = s.cpu.match, group = (p) => up.groups.find((x) => x.part === p), kind = s.ram.kind || '', ram = s.ram.totalGB;
  const cards = group('gpu'), chips = group('cpu'), shop = (x) => x.items.slice(0, 3).map((i) => ({ name: i.name, usd: i.usd || null, note: i.gain != null ? `About ${i.gain}% more frames. ${i.detail}` : i.detail }));
  const first = up.groups.find((x) => x.first);

  if (s.gpu) add('gpu', 'Graphics card', s.gpu.name, lap ? 'fixed' : cards && first === cards ? 'buy' : 'keep', lap ? 'It is part of this laptop and cannot be swapped.' : cards && first === cards ? `This sets your frame rate more than any other part. ${cards.why}` : cards ? 'A faster one exists, but another part should come first.' : g ? 'Nothing in your budget would be a clear step up.' : 'RigWingman does not recognize this card, so it cannot compare it.', { buy: !lap && cards && first === cards ? shop(cards) : [] });
  add('cpu', 'Processor', s.cpu.name, lap ? 'fixed' : chips && first === chips ? 'buy' : 'keep', lap ? 'It is part of this laptop and cannot be swapped.' : chips && first === chips ? `It holds your graphics card back. ${chips.why}` : chips ? 'It keeps up with your graphics card. Upgrade it after the card, not before.' : 'It is doing its job.', { buy: !lap && chips && first === chips ? shop(chips) : [] });

  const st = s.ram.sticks || [], run = st.length ? Math.min(...st.map((x) => x.running || Infinity)) : Infinity, rated = st.length ? Math.max(...st.map((x) => x.rated || 0)) : 0, have = `${ram || '?'} GB${kind ? ' ' + kind : ''}${st.length ? `, ${st.length} stick${st.length > 1 ? 's' : ''}` : ''}`;
  const kit = (gb) => `${gb}GB (2x${gb / 2}GB) ${kind} memory kit`.replace(/ {2,}/g, ' ');
  if (ram && ram < 16) add('ram', 'Memory', have, 'buy', `${ram} GB is too little for many new games. Memory costs far more than it used to, so buy 16 GB and no more for now. A used matching stick can save a lot.`, { buy: [{ name: kit(16), usd: null, note: `It must be ${kind || 'the same type as yours'}. Other types do not fit.` }] });
  else if (isFinite(run) && rated - run > 100) add('ram', 'Memory', have, 'free', `It runs at ${run} but you paid for ${rated}. One setting in the BIOS fixes that. See Fix it for the steps.`, { page: 'fix' });
  else if (live && live.ramLoad >= 92) add('ram', 'Memory', have, 'wait', 'It is nearly full right now. Close your browser and other apps first. Buy more only if games still stutter, because prices are at record highs.', { buy: [{ name: kit(32), usd: kind === 'DDR5' ? USD.ddr5x32 : null, note: 'Enough for games, streaming and a browser together.' }] });
  else add('ram', 'Memory', have, 'keep', ram >= 32 ? 'You have more than games need.' : 'Enough for most games. Memory is at record prices, so wait unless it fills up while you play.');

  const bad = s.disks.find((d) => /unhealthy|warning/i.test(d.health)), worn = s.disks.find((d) => d.wear >= 80 && d.wear <= 100), sys = s.volumes.find((v) => v.system), drives = s.disks.map((d) => `${d.name}`).join(', ') || 'Not listed', slow = s.bootDisk && /hdd/i.test(s.bootDisk.media);
  const one = { name: '1TB NVMe SSD', usd: USD.ssd1, note: 'If your motherboard has no M.2 slot, get a 2.5-inch SATA SSD.' }, two = { name: '2TB NVMe SSD', usd: USD.ssd2, note: 'Costs less for each game you can fit.' };
  if (bad) add('disk', 'Storage', drives, 'soon', `${bad.name} may be failing. Copy your files somewhere safe today, then replace it.`, { buy: [one, two] });
  else if (slow) add('disk', 'Storage', drives, 'buy', 'Windows runs from a hard drive. Moving it to an SSD is the change you will feel most.', { buy: [one, two] });
  else if (worn) add('disk', 'Storage', drives, 'soon', `${worn.name} has used ${worn.wear}% of its rated life. Keep a backup and plan to replace it.`, { buy: [one, two] });
  else if (sys && sys.freeGB / sys.sizeGB < .1) add('disk', 'Storage', drives, 'free', `Only ${sys.freeGB} GB is free on your Windows drive. Remove games you have finished before you buy space.`, { page: 'tune', buy: [two] });
  else if (sys && sys.sizeGB < 300 && sys.freeGB < 80) add('disk', 'Storage', drives, 'wait', `It is healthy but small. ${Math.round(sys.freeGB)} GB free holds one or two big games, because many need over 100 GB. ${lap ? 'A bigger drive is the one upgrade that makes sense in most laptops. An external SSD works too, without opening anything.' : 'A second drive gives you room.'}`, { buy: [one, two] });
  else add('disk', 'Storage', drives, 'keep', s.disks.some((d) => /hdd/i.test(d.media)) ? 'Healthy. Keep the games you play most on the SSD, because the hard drive loads slower.' : 'Healthy, with room to spare.');

  const board = [s.board.maker, s.board.model].filter(Boolean).join(' ') || 'Not listed', end = c && !lap && first === chips && !CPU_SHOP[c.socket], cap = c && g && cpuCap(c.score) < g.fps[RES[res]] * .85;
  if (lap) add('board', 'Motherboard', board, 'fixed', 'It is part of this laptop.');
  else if (end) add('board', 'Motherboard', board, 'buy', 'No faster processor fits it. A new processor means a new motherboard and new memory too, so add up all three first. A ready-built PC can cost less right now.', { buy: [{ name: 'B650 motherboard AM5', usd: null, note: 'Match the size to your case: ATX, Micro-ATX or Mini-ITX.' }] });
  else add('board', 'Motherboard', board, 'keep', `It does not add frames by itself.${cap || (chips && CPU_SHOP[c.socket]) ? ' It still takes faster processors. Update its BIOS before you fit one.' : ''}`);

  const pick = !lap && cards && first === cards ? cards.items[0] : null, now = wattsFor(g), later = pick ? +(/(\d+) W/.exec(pick.detail) || [0, 0])[1] : 0, need = Math.max(now, later), size = usual.find((w) => w >= need) || need, psu = +own.psu || 0, crash = (s.events && s.events.crashes) || 0, psuBuy = [{ name: `${size}W 80 Plus Gold power supply`, usd: null, note: 'Pick a known brand with a long warranty. A bad one can take other parts with it.' }];
  if (lap) add('battery', 'Battery', 'Built in', 'keep', 'If it lasts less than half as long as when it was new, it is worn out and can be replaced.');
  if (lap) add('psu', 'Power supply', 'Laptop charger', 'keep', 'Play plugged in with the charger that came with it. Smaller chargers slow a laptop down.');
  else if (!psu) add('psu', 'Power supply', 'No PC can read this', 'ask', `Look at the label on the power supply and choose its watts. Your PC needs about ${now} W${later > now ? `, or ${later} W with the ${pick.name}` : ''}.${crash > 1 ? ` Your PC shut down by itself ${crash} times this month, and a weak power supply is one cause.` : ''}`, { ask: true });
  else if (psu < now) add('psu', 'Power supply', `${psu} W`, 'soon', `Your graphics card asks for ${now} W or more. Too little power causes sudden shutdowns.`, { ask: true, buy: psuBuy });
  else if (own.old) add('psu', 'Power supply', `${psu} W, over 8 years old`, 'soon', 'It has enough watts, but most are only built to last 5 to 10 years. Replace it before it fails.', { ask: true, buy: psuBuy });
  else if (psu < later) add('psu', 'Power supply', `${psu} W`, 'keep', `Fine for now. If you buy the ${pick.name}, you need ${later} W, so add a power supply to the price.`, { ask: true, buy: psuBuy });
  else if (crash > 1) add('psu', 'Power supply', `${psu} W`, 'keep', `It has enough watts. Your PC shut down by itself ${crash} times this month though, so if temperatures look fine, test with another power supply.`, { ask: true });
  else add('psu', 'Power supply', `${psu} W`, 'keep', `Enough for your parts, which need about ${now} W.`, { ask: true });

  const most = (...v) => { const x = v.filter((y) => y != null); return x.length ? Math.max(...x) : null; }, tc = most(live && live.cpuTemp, hot.cpu), tg = most(live && live.gpuTemp, hot.gpu), lc = tempLevel('cpu', tc), lg = tempLevel('gpu', tg), fans = (live && live.fans) || [];
  if (tc == null && lap) add('cool', 'Cooling', 'Built in', 'keep', 'If the fan is loud or the keyboard gets hot, blow the dust out of the vents with canned air while the laptop is off, and play on a hard table instead of a bed.');
  else if (tc == null) add('cool', 'Processor cooler', 'No temperature yet', 'ask', 'RigWingman needs the processor temperature to judge it. The Temps page shows how to turn that on.', { page: 'temps' });
  else if (lc === 'bad') add('cool', lap ? 'Cooling' : 'Processor cooler', `Up to ${Math.round(tc)}\u00b0C`, 'free', 'Too hot. Clean out the dust first and check the fan spins, because that is free. If it stays hot, a better cooler is a cheap fix.', { page: 'fix', buy: lap ? [] : [{ name: `${c && c.socket && c.socket !== 'old' ? c.socket + ' ' : ''}tower CPU cooler`, usd: null, note: 'Check its height against your case. New thermal paste is usually in the box.' }] });
  else add('cool', lap ? 'Cooling' : 'Processor cooler', `Up to ${Math.round(tc)}\u00b0C`, 'keep', lc === 'warn' ? 'A little warm, but safe. Clean out the dust when you can.' : 'It keeps your processor cool.');
  if (!lap) add('fans', 'Case fans', fans.length ? `${fans.length} fan${fans.length > 1 ? 's' : ''} reporting` : 'None reporting', lc === 'bad' && lg === 'bad' ? 'buy' : 'keep', lc === 'bad' && lg === 'bad' ? 'Your processor and graphics card both run too hot, so hot air is stuck in the case. Clean it, then add fans at the front.' : tc == null && tg == null ? 'Nothing suggests a problem.' : 'Air is moving well enough. More fans would only add noise.', { buy: lc === 'bad' && lg === 'bad' ? [{ name: '120mm PWM case fan 2 pack', usd: null, note: 'Point them so air comes in the front and leaves at the back.' }] : [] });
  const rank = { soon: 0, free: 1, buy: 2, ask: 3, wait: 4, keep: 5, fixed: 6 }; return { when: WHEN, list: out.sort((a, b) => rank[a.state] - rank[b.state]), need: now };
}
module.exports = { everyPart, wattsFor };
