const { matchGpu, matchCpu, cpuCap, systemFps, findGpus, RES } = require('./match');
const { GPUS, GPU_SHOP, PRICE_DATE } = require('../data/gpus');
const { CPU_SHOP } = require('../data/cpus');
const FIXES = require('./fixes'), SHAPE = require('./shape');
const RAM_TYPE = { 20: 'DDR', 21: 'DDR2', 24: 'DDR3', 26: 'DDR4', 27: 'LPDDR', 28: 'LPDDR2', 29: 'LPDDR3', 30: 'LPDDR4', 34: 'DDR5', 35: 'LPDDR5' };

// Windows PowerShell 5 sometimes writes a list as {value:[...],Count:n}. Turn those back into lists.
function normalize(x) {
  if (Array.isArray(x)) return x.map(normalize);
  if (x && typeof x === 'object') {
    if (Array.isArray(x.value) && 'Count' in x) return x.value.map(normalize);
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, normalize(v)]));
  }
  return x;
}

function describe(rawScan) {
  const s = SHAPE.scan(normalize(rawScan));
  s.gpus = [].concat(s.gpus || []).map((g) => ({ ...g, match: matchGpu(g.name, g.vramGB) }));
  // The strongest card does the gaming, even when the monitor hangs off the built-in one.
  const gpu = [...s.gpus].sort((a, b) => (b.match ? b.match.fps[0] : 0) - (a.match ? a.match.fps[0] : 0))[0] || null;
  const screen = s.gpus.filter((g) => g.width).sort((a, b) => b.width - a.width)[0];
  s.disks = [].concat(s.disks || []); s.volumes = [].concat(s.volumes || []); s.badDevices = [].concat(s.badDevices || []);
  s.ram = s.ram || { totalGB: 0, sticks: [] }; s.ram.sticks = [].concat(s.ram.sticks || []);
  s.ram.kind = RAM_TYPE[(s.ram.sticks[0] || {}).type] || null;
  s.system = s.system || {}; s.cpu = s.cpu || { name: 'Unknown processor' }; s.board = s.board || {}; s.events = s.events || {};
  s.cpu.match = matchCpu(s.cpu.name);
  s.gpu = gpu;
  s.screen = screen ? { width: screen.width, height: screen.height, hz: screen.hz } : null;
  s.nativeRes = !screen || screen.height <= 1200 ? '1080p' : screen.height <= 1600 ? '1440p' : '4K';
  const sys = s.volumes.find((v) => v.system);
  s.bootDisk = (sys && s.disks.find((d) => d.id === sys.disk)) || (s.disks.length === 1 ? s.disks[0] : null);
  return s;
}

function balance(s, res) {
  const g = s.gpu && s.gpu.match, c = s.cpu.match;
  if (!g || !c) return { known: false, title: 'Balance unknown', text: `RigWingman does not recognize your ${!g ? 'graphics card' : 'processor'} yet, so it cannot compare the two. Pick the closest match under Settings, or use "Check while I play" under Temps.` };
  const gf = g.fps[RES[res]], cf = cpuCap(c.score);
  const limiter = gf <= cf ? 'gpu' : 'cpu';
  const gap = 1 - Math.min(gf, cf) / Math.max(gf, cf);
  const fps = Math.round(systemFps(g, c, res));
  const out = { known: true, limiter, gap, fps, gpuFps: Math.round(gf), cpuFps: Math.round(cf), est: !!(g.est || c.est) };
  if (gap < 0.15) return { ...out, limiter: null, title: 'Well balanced', text: `At ${res} your processor and graphics card are closely matched. Neither one is wasting the other.` };
  if (limiter === 'gpu' && g.integrated) return { ...out, title: 'Your graphics are built into the processor', text: s.system && s.system.laptop ? 'That is fine for light and older games. In a laptop it cannot be swapped, so for big games use low settings at 720p, or play them from the cloud.' : 'That is fine for light and older games. Adding a graphics card would change this PC more than anything else.' };
  if (limiter === 'gpu' && s.system && s.system.laptop) return { ...out, title: 'Your graphics chip sets the pace', text: 'That is normal in a gaming laptop. It cannot be swapped, so lower the graphics settings for more frames, and always play plugged in.' };
  if (limiter === 'gpu') return { ...out, title: 'Your graphics card sets the pace', text: gap < 0.5
    ? `That is how a healthy gaming PC behaves at ${res}. Lowering graphics settings will raise your frame rate.`
    : `At ${res} your processor could handle far more frames than the graphics card can draw. A faster graphics card would help most.` };
  return { ...out, title: 'Your processor is holding back your graphics card', text: `At ${res} the graphics card could draw about ${Math.round(gap * 100)}% more than the processor can feed it. Playing at a higher resolution, or a faster processor, puts that power to use.`.replace(/about \d+%/, `about ${Math.round((gf / cf - 1) * 100)}%`) };
}

const TEMP = { cpu: [80, 92], gpu: [80, 88], disk: [65, 78], hot: [95, 105] };
const tempLevel = (kind, v) => (v == null ? null : v >= TEMP[kind][1] ? 'bad' : v >= TEMP[kind][0] ? 'warn' : 'good');

function health(s, live, hidden = []) {
  const L = [];
  const add = (id, level, part, title, why, fix, cost) => L.push({ id, level, part, title, why, fix, cost: cost || null, ...(FIXES[id] || {}) });
  for (const d of s.disks) {
    if (/unhealthy/i.test(d.health)) add('disk-failing', 'bad', 'disk', `${d.name} is failing`, 'Windows reports this drive as unhealthy. Drives in this state can stop working without warning.', 'Copy anything you care about to another drive today, then replace this one.');
    else if (/warning/i.test(d.health)) add('disk-warning', 'bad', 'disk', `${d.name} is showing warning signs`, 'Windows has flagged this drive.', 'Back up your files now and plan to replace the drive.');
    if (d.wear != null && d.wear >= 80 && d.wear <= 100) add('disk-worn', 'warn', 'disk', `${d.name} has used ${d.wear}% of its rated life`, 'SSDs wear out slowly as they are written to.', 'Keep a backup and plan a replacement.');
  }
  for (const v of s.volumes) {
    const pct = v.freeGB / v.sizeGB;
    if (v.system && (pct < 0.1 || v.freeGB < 20)) add(v.freeGB < 30 ? 'disk-full' : 'disk-low', v.freeGB < 30 ? 'warn' : 'info', 'disk', `Drive ${v.id} is ${v.freeGB < 30 ? 'almost full' : 'getting full'} (${v.freeGB} GB left)`, 'Windows needs free space for updates and temporary files. A full drive slows the whole PC down.', 'Open Settings > System > Storage, run Temporary files, and uninstall games you have finished.', 'Free');
  }
  if (s.bootDisk && /hdd/i.test(s.bootDisk.media)) add('boot-hdd', 'warn', 'disk', 'Windows runs from a hard drive', 'A spinning hard drive is the biggest cause of slow startups and long loading screens.', 'Move Windows to an SSD. It is the most noticeable upgrade this PC can get.');
  const st = s.ram.sticks;
  if (s.ram.totalGB && s.ram.totalGB < 16) add('ram-low', 'warn', 'ram', `${s.ram.totalGB} GB of memory is low for new games`, 'Many current games ask for 16 GB. Running short causes stutter.', 'Move to 16 GB, or 32 GB if you keep a browser and Discord open.');
  if (st.length === 1 && !s.system.laptop) add('ram-single', 'warn', 'ram', 'Memory is running on one stick', 'Two matching sticks give the processor twice the path to memory, which helps frame rates.', 'Add a matching stick, or swap to a two-stick kit.');
  const run = st.length ? Math.min(...st.map((x) => x.running || Infinity)) : Infinity, rated = st.length ? Math.max(...st.map((x) => x.rated || 0)) : 0;
  const fixXmp = 'Restart, press Delete or F2 to enter the BIOS, and turn on XMP (Intel) or EXPO/DOCP (AMD). Save and exit.';
  if (isFinite(run) && rated - run > 100) add('ram-slow', 'warn', 'ram', `Memory runs at ${run} but is rated for ${rated}`, 'You paid for faster memory than you are using.', fixXmp, 'Free');
  else if (!s.system.laptop && ((s.ram.kind === 'DDR4' && run <= 2666) || (s.ram.kind === 'DDR5' && run <= 4800))) add('ram-basic', 'info', 'ram', `Memory is at a basic speed (${run} MT/s)`, 'Most gaming memory is sold with a faster profile that is off by default.', `Check the speed printed on your memory. If it is higher than ${run}: ${fixXmp.toLowerCase().replace('bios', 'BIOS').replace('xmp (intel)', 'XMP (Intel)').replace('expo/docp (amd)', 'EXPO/DOCP (AMD)').replace('delete or f2', 'Delete or F2')}`, 'Free');
  if (s.screen && s.screen.hz && s.screen.hz <= 60 && !s.system.laptop) add('screen-60', 'info', 'screen', `Your monitor is running at ${s.screen.hz} Hz`, 'Gaming monitors often start at 60 Hz until you change it, so you may be missing smoother motion.', 'Open Settings > System > Display > Advanced display and pick the highest refresh rate offered.', 'Free');
  if (s.gpu && s.gpu.driverDate) {
    const age = (Date.now() - Date.parse(s.gpu.driverDate)) / 864e5;
    if (age > 270 && s.gpu.match && !s.gpu.match.integrated) add('gpu-driver', 'info', 'gpu', `Graphics driver is ${Math.floor(age / 30.4)} months old`, 'Newer drivers bring fixes and better performance in new games.', 'Update through the NVIDIA app, AMD Software, or Intel Graphics Software.', 'Free');
  }
  const e = s.events;
  if (e.hardware > 0) add('hw-errors', e.hardware > 5 ? 'bad' : 'warn', 'cpu', `Windows logged ${e.hardware} hardware error${e.hardware > 1 ? 's' : ''} this month`, 'These come from the processor, memory or a card slot. Unstable overclocks are a common cause.', 'Return any overclock to default. If errors continue, run Windows Memory Diagnostic from the Start menu.');
  if (e.crashes > 1) add('shutdowns', e.crashes > 4 ? 'bad' : 'warn', 'system', `This PC shut down unexpectedly ${e.crashes} times this month`, 'Causes include power cuts, holding the power button, overheating or a weak power supply.', 'If it happens while gaming, watch temperatures here first. If they look fine, suspect the power supply.');
  if (e.disk > 0) add('disk-errors', 'warn', 'disk', `Windows logged ${e.disk} drive error${e.disk > 1 ? 's' : ''} this month`, 'A loose cable or an ageing drive can cause these.', 'Back up your files. On a desktop, reseat the drive cable.');
  if (e.gpuReset > 2) add('gpu-reset', 'warn', 'gpu', `The graphics driver restarted ${e.gpuReset} times this month`, 'That shows up as a black flash or a game crash.', 'Reinstall the graphics driver and remove any graphics overclock.');
  for (const b of s.badDevices.slice(0, 3)) add('device-driver', 'info', 'system', `${b.name || 'A device'} has a driver problem`, `Windows reports error code ${b.code} for it.`, 'Open Device Manager, right-click the device, and choose Update driver.', 'Free');
  const own = s.gpus.find((g) => g.match && !g.match.integrated);
  if (own && !s.system.laptop && !own.width && s.gpus.some((g) => g.width && g.match && g.match.integrated)) add('wrong-port', 'bad', 'gpu', 'Your monitor is not plugged into your graphics card', `The picture comes from the small chip in your processor, so games may ignore your ${own.name}.`, 'Move the monitor cable to a port on the graphics card, lower down on the back of the PC.', 'Free');
  // Two processor families can be damaged for good by an old BIOS, so an old date is worth a warning even when all seems well.
  const bios = Date.parse(s.board.biosDate || ''), chip = s.cpu.name || '';
  if (!s.system.laptop && bios < Date.parse('2024-10-01') && /\bi(5-1[34]600K|7-1[34]700|9-1[34]900)(?!H)/i.test(chip)) add('bios-intel', 'bad', 'cpu', 'Your BIOS is too old for this processor', 'Some 13th and 14th generation Intel chips slowly damage themselves and start to crash. Intel fixed the cause in a BIOS update from late 2024, and yours is older. The update cannot undo damage, so sooner is better.', 'Update the BIOS from your motherboard maker.', 'Free');
  if (!s.system.laptop && bios < Date.parse('2023-05-15') && /Ryzen \d 7\d00X3D/i.test(chip)) add('bios-ryzen', 'bad', 'cpu', 'Your BIOS is too old for this processor', 'Early BIOS versions could give Ryzen 7000X3D chips too much voltage and burn them out. AMD limited it in a BIOS update from May 2023, and yours is older.', 'Update the BIOS from your motherboard maker.', 'Free');
  if (/Windows 10\b/.test(s.system.os || '')) add('win10', 'warn', 'system', 'Windows 10 no longer gets regular security updates', 'Microsoft ended free support in October 2025, so new security holes stay open.', 'Move to Windows 11 if this PC supports it. It is a free upgrade.', 'Free');
  if (s.system.uptimeHours > 24 * 10) add('uptime', 'info', 'system', `This PC has not restarted in ${Math.floor(s.system.uptimeHours / 24)} days`, 'A restart clears stuck programs and finishes updates.', 'Save your work and restart.', 'Free');
  if (live) {
    if (live.ramLoad >= 90) add('ram-full', 'warn', 'ram', `Memory is ${Math.round(live.ramLoad)}% full right now`, 'When memory fills up, Windows uses your drive instead, which causes stutter.', 'Close programs you are not using. Browsers are often the biggest.', 'Free');
    const t = (kind, v, part, name) => {
      const lv = tempLevel(kind, v);
      if (lv === 'warn' || lv === 'bad') add(`${part}-hot`, lv, part, `${name} is ${lv === 'bad' ? 'too hot' : 'running warm'} (${Math.round(v)}°C)`, 'Hot parts slow themselves down to stay safe, which costs frame rate.', part === 'cpu' ? 'Clear dust from the cooler, check its fan spins, and give the case some airflow. Old thermal paste can also be the cause.' : 'Clear dust from the fans and leave space around the PC for air.');
    };
    t('cpu', live.cpuTemp, 'cpu', 'Processor'); t('gpu', live.gpuTemp, 'gpu', 'Graphics card');
    for (const d of live.drives || []) t('disk', d.temp, 'disk', d.name);
  }
  // Urgent problems always stay on the list.
  const skipped = L.filter((x) => x.level !== 'bad' && hidden.includes(x.id)).length;
  if (skipped) L.splice(0, L.length, ...L.filter((x) => x.level === 'bad' || !hidden.includes(x.id)));
  const rank = { bad: 0, warn: 1, info: 2 };
  L.sort((a, b) => rank[a.level] - rank[b.level]);
  const bad = L.filter((x) => x.level === 'bad').length, warn = L.filter((x) => x.level === 'warn').length;
  const verdict = bad ? 'Needs attention' : warn > 2 ? 'Some things to fix' : warn ? 'Healthy, with a few fixes' : 'Healthy';
  return { issues: L, hidden: skipped, verdict, level: bad ? 'bad' : warn ? 'warn' : 'good' };
}

const free = (s) => Math.max(0, ...s.volumes.map((v) => v.freeGB));
function gameVerdict(game, s, res) {
  const g = s.gpu && s.gpu.match, c = s.cpu.match;
  const P = (k) => (typeof k === 'string' ? findGpus(k)[0] : k), C = (k) => (typeof k === 'string' ? matchCpu(k) : k);
  const mg = P(game.minGpu), rg = P(game.recGpu) || mg, mc = C(game.minCpu), rc = C(game.recCpu) || mc;
  if (!g || !c || !rg || !rc) return { level: 'unknown', label: 'Cannot tell', notes: ['The requirements or your parts could not be matched. Compare them by eye below.'] };
  const i = RES[res], scale = g.fps[i] / g.fps[0];
  const notes = [];
  const gNow = g.fps[0] * scale;
  const okGpu = !mg || g.fps[0] >= mg.fps[0] * 0.9, okCpu = !mc || c.score >= mc.score * 0.85;
  const okRam = !game.minRam || s.ram.totalGB >= game.minRam * 0.9;
  const limGpu = gNow / rg.fps[0], limCpu = (c.score / rc.score) * 1.25;
  const fps = Math.round((game.target || 60) * Math.min(limGpu, limCpu));
  const limiter = limGpu <= limCpu ? 'graphics card' : 'processor';
  if (!okGpu) notes.push('Your graphics card is below the minimum.');
  if (!okCpu) notes.push('Your processor is below the minimum.');
  if (!okRam) notes.push(`It needs ${game.minRam} GB of memory and you have ${s.ram.totalGB} GB.`);
  else if (game.recRam && s.ram.totalGB < game.recRam * 0.9) notes.push(`It recommends ${game.recRam} GB of memory. You may see stutter with ${s.ram.totalGB} GB.`);
  if (game.gb && s.volumes.length && free(s) < game.gb) notes.push(`It needs ${game.gb} GB free. Your roomiest drive has ${free(s)} GB.`);
  let level, label;
  // Official minimums are written for a smooth picture. A PC a little below them often still runs the game small and plain, so that is said instead of a flat no.
  const close = !okRam ? false : g.fps[0] >= (mg ? mg.fps[0] * .4 : 0) && (!mc || c.score >= mc.score * .7) && !(mg && /^rtx|^arc/.test(mg.key || ''));
  if ((!okGpu || !okCpu) && close) { level = 'try'; label = 'Worth a try at 720p'; notes.length = 0; notes.push(`Your ${!okGpu ? 'graphics are' : 'processor is'} a little below the official minimum. It can still run at 1280 x 720 with everything on Low, but do not expect it to be smooth all the time.`); if (game.gb && s.volumes.length && free(s) < game.gb) notes.push(`It needs ${game.gb} GB free. Your roomiest drive has ${free(s)} GB.`); }
  else if (!okGpu || !okCpu || !okRam) { level = 'no'; label = 'Below minimum'; }
  else if (Math.min(limGpu, limCpu) >= 1.6) { level = 'max'; label = 'Maximum settings'; }
  else if (Math.min(limGpu, limCpu) >= 0.95) { level = 'high'; label = 'High settings'; }
  else if (Math.min(limGpu, limCpu) >= 0.6) { level = 'med'; label = 'Medium settings'; }
  else { level = 'low'; label = 'Low settings'; }
  return { level, label, fps: level === 'no' || level === 'try' ? null : Math.min(fps, 300), limiter, notes, card: Math.round((game.target || 60) * limGpu), chip: Math.round((game.target || 60) * limCpu) };
}

function upgrades(s, res, budget) {
  const g = s.gpu && s.gpu.match, c = s.cpu.match, out = { priceDate: PRICE_DATE, groups: [], note: null };
  const cap = budget || Infinity;
  if (s.bootDisk && /hdd/i.test(s.bootDisk.media)) out.groups.push({ part: 'disk', first: true, title: 'Move Windows to an SSD', why: 'Your PC starts from a hard drive. An SSD makes everything load faster.', items: [{ name: '1TB NVMe SSD', tag: 'Best first upgrade', detail: 'If your motherboard has no M.2 slot, get a 2.5-inch SATA SSD instead.' }] });
  if (s.ram.totalGB && s.ram.totalGB < 16) out.groups.push({ part: 'ram', first: true, title: 'Add memory', why: `You have ${s.ram.totalGB} GB. 16 GB is the working minimum for new games.`, items: [{ name: `16GB (2x8GB) ${s.ram.kind || ''} memory kit`.replace('  ', ' '), tag: 'Enough for most games', detail: 'Match the type your motherboard takes. DDR4 and DDR5 do not fit each other.' }, { name: `32GB (2x16GB) ${s.ram.kind || ''} memory kit`.replace('  ', ' '), tag: 'Room to spare', detail: 'Better if you stream or keep many apps open.' }] });
  if (s.system.laptop) { out.note = 'This is a laptop, so the processor and graphics card are fixed in place. Memory and storage are often the only parts you can change. Check your model before buying.'; return out; }
  if (!g || !c) { out.note = 'RigWingman does not recognize one of your main parts, so it cannot estimate gains from a new graphics card or processor.'; return out; }
  const now = systemFps(g, c, res);
  const mk = (x, fps, extra) => ({ name: x.name, usd: x.usd || null, fps: Math.round(fps), gain: Math.round((fps / now - 1) * 100), ...extra });
  const cards = GPU_SHOP.map((x) => mk(x, systemFps(GPUS[x.key], c, res), { detail: `Look for a ${x.psu} W or larger power supply.`, wasted: GPUS[x.key].fps[RES[res]] > cpuCap(c.score) * 1.15 })).filter((x) => x.gain >= 20 && x.usd <= cap);
  const chips = (CPU_SHOP[c.socket] || []).map((x) => mk(x, systemFps(g, { score: x.score }, res), { detail: `Fits your ${c.socket} motherboard. Update the BIOS before swapping.` })).filter((x) => x.gain >= 10 && (!x.usd || x.usd <= cap));
  const pick = (list) => {
    if (!list.length) return [];
    const priced = list.filter((x) => x.usd), by = (f) => [...(priced.length ? priced : list)].sort(f)[0];
    const value = by((a, b) => (b.gain / (b.usd || 1)) - (a.gain / (a.usd || 1))), fast = [...list].sort((a, b) => b.gain - a.gain)[0];
    // The biggest gain is only worth naming if a cheaper part does not land within a few percent of it.
    const top = [...list].filter((x) => x.gain >= fast.gain - 5).sort((a, b) => (a.usd || 0) - (b.usd || 0))[0];
    const mid = list.filter((x) => x !== value && x !== top && x.gain > value.gain && x.gain < top.gain).sort((a, b) => (b.gain / (b.usd || 1)) - (a.gain / (a.usd || 1)))[0];
    const r = [{ ...value, tag: priced.length ? 'Most frames per dollar' : 'Good step up' }];
    if (mid) r.push({ ...mid, tag: 'In between' });
    if (top !== value) r.push({ ...top, tag: 'Biggest jump' });
    return r;
  };
  const gpuGroup = { part: 'gpu', title: 'Graphics card', why: `Your ${s.gpu.name} manages about ${Math.round(g.fps[RES[res]])} fps in demanding games at ${res}.`, items: pick(cards) };
  const cpuGroup = { part: 'cpu', title: 'Processor', why: `Your processor can feed about ${Math.round(cpuCap(c.score))} fps in demanding games.`, items: pick(chips) };
  const cpuLimits = cpuCap(c.score) < g.fps[RES[res]] * 0.85;
  if (cpuLimits && !chips.length) {
    if (!CPU_SHOP[c.socket]) cpuGroup.items = [{ name: 'Ryzen 5 9600X', usd: 173, tag: 'New platform', detail: 'Nothing faster fits your motherboard. Going further also means a new AM5 motherboard and DDR5 memory, so price all three together.', gain: Math.round((systemFps(g, { score: 72.6 }, res) / now - 1) * 100), fps: Math.round(systemFps(g, { score: 72.6 }, res)) }];
  }
  const pair = (cpuLimits ? [cpuGroup, gpuGroup] : [gpuGroup, cpuGroup]).filter((x) => x.items.length);
  if (pair[0] && !out.groups.length) pair[0].first = true;
  out.groups.push(...pair);
  if (!pair.length) out.note = budget ? `Nothing within $${budget} would make a clear difference at ${res}. Save your money, or raise the budget.` : `Nothing on sale today would make a clear difference at ${res}. Save your money.`;
  return out;
}

// Turn samples taken during play into an answer.
function judgeSession(samples, frames) {
  const busy = samples.filter((x) => x.gpuLoad != null || x.cpuLoad != null);
  if (busy.length < 5) return { title: 'Not enough data', text: 'Record at least a minute of actual gameplay.', part: null };
  const avg = (k) => { const v = busy.map((x) => x[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const max = (k) => { const v = busy.map((x) => x[k]).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
  const st = { seconds: busy.length * 2, gpuLoad: avg('gpuLoad'), cpuLoad: avg('cpuLoad'), cpuPeakCore: avg('cpuMaxCore'), ramLoad: max('ramLoad'), vram: max('vramLoad'), cpuTemp: max('cpuTemp'), gpuTemp: max('gpuTemp') };
  if (frames) { st.fps = frames.fps; st.low = frames.low; }
  const side = [];
  if (frames && frames.fps >= 30 && frames.low < frames.fps * .45) side.push(`It hitched: ${frames.fps} fps on average, but the slowest moments fell to ${frames.low}. Try the Stutter steps on Fix it.`);
  if (st.ramLoad >= 92) side.push('Memory filled up. More memory would reduce stutter.');
  if (st.vram >= 95) side.push('Graphics memory filled up. Lower texture quality first.');
  if (tempLevel('cpu', st.cpuTemp) === 'bad') side.push(`The processor reached ${Math.round(st.cpuTemp)}°C and probably slowed itself down.`);
  if (tempLevel('gpu', st.gpuTemp) === 'bad') side.push(`The graphics card reached ${Math.round(st.gpuTemp)}°C and probably slowed itself down.`);
  const done = (part, title, text) => ({ part, title, text, side, stats: st });
  // How long the card worked on each frame is the surest sign of all.
  if (frames && frames.gpuBusy >= 92) return done('gpu', 'The graphics card was the limit', 'It worked through every frame without a break, which is normal and healthy. Lower graphics settings or resolution for more frames.');
  if (st.gpuLoad == null) return done(null, 'Graphics card load was not readable', 'Without it RigWingman cannot name the limit.');
  if (st.gpuLoad >= 90) return done('gpu', 'The graphics card was the limit', 'It ran flat out, which is normal and healthy. Lower graphics settings or resolution for more frames.');
  if (st.cpuLoad >= 85 || st.cpuPeakCore >= 90) return done('cpu', 'The processor was the limit', 'The graphics card sat waiting. Lower crowd, view distance and physics settings, or raise the resolution at no cost.');
  if (st.gpuLoad < 30) return done(null, 'This looked like idle time', 'The graphics card was barely used. Record while you are in a match, not a menu.');
  return done(null, 'Nothing was maxed out', 'A frame rate cap or V-Sync is the usual reason. If the game still felt slow, one processor core may be the limit.');
}
module.exports = { describe, balance, health, gameVerdict, upgrades, judgeSession, tempLevel, normalize };
