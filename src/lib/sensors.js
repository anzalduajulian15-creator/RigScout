// Boil the raw sensor tree down to the handful of numbers people care about.
function summarize(raw, gpuName) {
  const hw = [].concat(raw.hw || []);
  const get = (h, t, ...names) => {
    for (const n of names) { const s = (h ? h.sensors : []).find((x) => x.t === t && (n instanceof RegExp ? n.test(x.n) : x.n === n)); if (s) return s.v; }
    return null;
  };
  const pos = (v) => (v > 0 ? v : null);
  for (const h of hw) h.sensors = [].concat(h.sensors || []);
  const cpu = hw.find((h) => h.type === 'Cpu');
  const cards = hw.filter((h) => /^Gpu/.test(h.type));
  const bare = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const gpu = cards.find((h) => gpuName && bare(h.name) === bare(gpuName)) || cards.find((h) => h.type === 'GpuNvidia') || cards.find((h) => h.type === 'GpuAmd') || cards[0];
  const mem = hw.find((h) => h.type === 'Memory' && !/virtual/i.test(h.name));
  const used = get(gpu, 'SmallData', 'GPU Memory Used', /D3D Dedicated Memory Used/), total = get(gpu, 'SmallData', 'GPU Memory Total', /D3D Dedicated Memory Total/);
  const seen = new Set(), fans = [];
  for (const h of hw) for (const s of h.sensors) if (s.t === 'Fan' && s.v > 0 && !seen.has(s.n)) { seen.add(s.n); fans.push({ name: s.n, rpm: Math.round(s.v) }); }
  return {
    cpuTemp: pos(get(cpu, 'Temperature', 'CPU Package', /Tctl|Tdie/, 'Core Max', 'Core Average', /Core/)),
    cpuLoad: get(cpu, 'Load', 'CPU Total'), cpuMaxCore: get(cpu, 'Load', 'CPU Core Max'),
    cpuPower: pos(get(cpu, 'Power', 'CPU Package', 'Package')),
    gpuName: gpu ? gpu.name : null, gpuTemp: pos(get(gpu, 'Temperature', 'GPU Core', /Core/)), gpuHot: pos(get(gpu, 'Temperature', /Hot ?Spot/i)),
    gpuLoad: get(gpu, 'Load', 'GPU Core', 'D3D 3D'), gpuFan: (get(gpu, 'Fan', /./) == null ? null : Math.round(get(gpu, 'Fan', /./))), gpuPower: pos(get(gpu, 'Power', /Package|Board|Total/)),
    vramUsed: used, vramTotal: total, vramLoad: used != null && total > 0 ? (used / total) * 100 : null,
    ramLoad: get(mem, 'Load', 'Memory'), ramUsed: get(mem, 'Data', 'Memory Used'),
    boardTemp: pos(get(hw.find((h) => h.type === 'Motherboard'), 'Temperature', /system|motherboard/i)),
    drives: hw.filter((h) => h.type === 'Storage').map((h) => ({ name: h.name, temp: pos(get(h, 'Temperature', 'Temperature', 'Composite Temperature', /^Temperature/)), life: get(h, 'Level', /life/i) })),
    fans, driver: raw.driver,
  };
}
module.exports = { summarize };
