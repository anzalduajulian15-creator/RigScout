// Turns PresentMon's list of frames into the numbers players know: frame rate and the slowest 1%.
const STEP = 0.1, BINS = 10000;
function reader() {
  let at = null;
  return (line) => {
    const c = String(line).trim().split(',');
    if (!at) { const i = c.indexOf('MsBetweenPresents'); if (i >= 0) at = { ms: i, gpu: c.indexOf('MsGPUBusy'), app: c.indexOf('Application') }; return null; }
    const ms = +c[at.ms], gpu = at.gpu < 0 ? NaN : +c[at.gpu]; return ms > 0 && ms < 5000 ? { ms, gpu: Number.isFinite(gpu) ? gpu : null, app: c[at.app] } : null;
  };
}
// Counts frames by length, so an evening of play takes no more memory than a minute.
function tally() {
  const bins = new Uint32Array(BINS + 1); let n = 0, sum = 0, busy = 0, seen = 0;
  return {
    add(f) { bins[Math.min(BINS, Math.floor(f.ms / STEP))]++; n++; sum += f.ms; if (f.gpu != null) { busy += Math.min(f.gpu, f.ms); seen += f.ms; } },
    get() {
      if (n < 5) return null; let left = Math.max(1, Math.round(n * .01)), i = BINS; for (; i > 0; i--) { left -= bins[i]; if (left <= 0) break; }
      return { n, fps: 1000 * n / sum, low: Math.min(1000 * n / sum, 1000 / ((i + 1) * STEP)), gpuBusy: seen > 0 ? Math.min(100, busy / seen * 100) : null, secs: sum / 1000 };
    },
  };
}
module.exports = { reader, tally };
