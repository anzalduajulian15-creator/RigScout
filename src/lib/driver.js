// Says in plain words whether the graphics driver is old, and where the right one is.
const SITES = { nvidia: ['NVIDIA', 'https://www.nvidia.com/en-us/drivers/'], amd: ['AMD', 'https://www.amd.com/en/support/download/drivers.html'], intel: ['Intel', 'https://www.intel.com/content/www/us/en/download-center/home.html'] };
const maker = (n) => (/nvidia|geforce|quadro/i.test(n) ? 'nvidia' : /\bamd\b|radeon/i.test(n) ? 'amd' : /intel|\barc\b/i.test(n) ? 'intel' : null);
// Windows shows NVIDIA's 560.94 as 32.0.15.6094.
const friendly = (n, v) => { const d = String(v || '').replace(/\D/g, ''); return maker(n) === 'nvidia' && d.length >= 7 ? `${d.slice(-5, -2).replace(/^0/, '')}.${d.slice(-2)}` : v || null; };
function check(gpu, now = Date.now()) {
  if (!gpu) return null; const m = maker(gpu.name || ''), days = gpu.driverDate ? Math.floor((now - Date.parse(gpu.driverDate)) / 864e5) : null; if (!m || days == null || !Number.isFinite(days)) return m ? { maker: SITES[m][0], url: SITES[m][1], version: friendly(gpu.name, gpu.driver), days: null, state: 'unknown', text: 'Windows does not say how old this driver is.' } : null;
  const age = days < 45 ? 'about a month' : `${Math.round(days / 30.4)} months`, basic = /microsoft basic/i.test(gpu.name);
  const state = basic || days > 270 ? 'old' : days > 120 ? 'aging' : 'fresh';
  return { maker: SITES[m][0], url: SITES[m][1], version: friendly(gpu.name, gpu.driver), days, state, text: state === 'fresh' ? 'Recent enough. No need to do anything.' : state === 'aging' ? `It is ${age} old. Update it if a new game runs badly, otherwise it can wait.` : `It is ${age} old. A new one can fix crashes and speed up new games, and it is free.` };
}
module.exports = { check, friendly };
