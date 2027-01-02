// Windows sometimes leaves things out or answers oddly. This gives the rest of RigWingman the same tidy shape every time.
const num = (v, d = null) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? n : d; };
const str = (v, d = null) => { const s = typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f]/g, ' ').trim() : ''; return s && s !== 'NaN' ? s.slice(0, 200) : d; };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), list = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : []).filter((x) => x && typeof x === 'object' && !Array.isArray(x)), date = (v) => { const s = str(v); return s && Number.isFinite(Date.parse(s)) ? s : null; };
const known = (v) => { const s = str(v, ''); return /^(none|unknown|undefined|not specified|to be filled.*|default string|n\/a|0+)$/i.test(s) ? '' : s; };
function scan(raw) {
  const r = obj(raw), y = obj(r.system), c = obj(r.cpu), b = obj(r.board), m = obj(r.ram), e = obj(r.events);
  return {
    admin: r.admin === true, errors: (Array.isArray(r.errors) ? r.errors : []).map((x) => str(x)).filter(Boolean), steamPath: str(r.steamPath), fastPort: typeof r.fastPort === 'boolean' ? r.fastPort : null,
    system: { maker: str(y.maker), model: str(y.model), os: str(y.os), build: str(y.build), uptimeHours: num(y.uptimeHours), laptop: y.laptop === true },
    cpu: { name: str(c.name, 'Unknown processor'), cores: num(c.cores), threads: num(c.threads), clockMHz: num(c.clockMHz), socket: str(c.socket) }, board: { maker: str(b.maker), model: str(b.model), bios: str(b.bios), biosDate: date(b.biosDate) },
    gpus: list(r.gpus).map((g) => ({ name: str(g.name, 'Unknown graphics card'), vramGB: num(g.vramGB, 0), driver: str(g.driver), driverDate: date(g.driverDate), width: num(g.width), height: num(g.height), hz: num(g.hz) })),
    ram: { totalGB: num(m.totalGB, 0), slots: num(m.slots), sticks: list(m.sticks).map((x) => ({ gb: num(x.gb), rated: num(x.rated), running: num(x.running), type: num(x.type), maker: known(x.maker), part: known(x.part), slot: str(x.slot, '') })) },
    disks: list(r.disks).map((d, i) => ({ id: str(d.id, 'x' + i), name: str(d.name, 'Unnamed drive'), media: str(d.media, ''), bus: str(d.bus, ''), sizeGB: num(d.sizeGB, 0), health: str(d.health, ''), wear: num(d.wear) })),
    volumes: list(r.volumes).filter((v) => str(v.id) && num(v.sizeGB) > 0 && num(v.freeGB) != null).map((v) => ({ id: str(v.id), label: str(v.label, ''), sizeGB: num(v.sizeGB), freeGB: num(v.freeGB), system: v.system === true, disk: str(v.disk) })),
    badDevices: list(r.badDevices).filter((x) => num(x.code) > 0).map((x) => ({ name: str(x.name), code: num(x.code) })), events: { crashes: num(e.crashes), hardware: num(e.hardware), disk: num(e.disk), gpuReset: num(e.gpuReset) },
  };
}
const LIVE = ['cpuTemp', 'cpuLoad', 'cpuMaxCore', 'cpuPower', 'gpuTemp', 'gpuHot', 'gpuLoad', 'gpuFan', 'gpuPower', 'vramUsed', 'vramTotal', 'vramLoad', 'ramLoad', 'ramUsed', 'boardTemp'];
function live(raw) {
  if (!raw || typeof raw !== 'object') return null; const o = { ...raw }; for (const k of LIVE) o[k] = num(raw[k]);
  o.gpuName = str(raw.gpuName); o.drives = list(raw.drives).map((d) => ({ name: str(d.name, 'A drive'), temp: num(d.temp), life: num(d.life) })); o.fans = list(raw.fans).filter((f) => num(f.rpm) > 0).map((f) => ({ name: str(f.name, 'Fan'), rpm: num(f.rpm) })); return o;
}
module.exports = { scan, live };
