const { Worker } = require('worker_threads'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
// Run from text so it also works from inside the packaged archive.
const code = fs.readFileSync(path.join(__dirname, 'bench-worker.js'), 'utf8');
const run = (ms) => new Promise((ok, no) => { const w = new Worker(code, { eval: true, workerData: { ms } }); w.once('message', (m) => ok(m.rounds)); w.once('error', no); });
async function cpu(ms = 4000) {
  const one = await run(ms), all = await Promise.all(Array.from({ length: Math.max(1, os.cpus().length) }, () => run(ms)));
  return { single: Math.round((one / ms) * 1000), multi: Math.round((all.reduce((a, b) => a + b, 0) / ms) * 1000) };
}
// Waits for the drive to confirm the data, so Windows cannot answer from memory. Always removes its file.
async function diskWrite(dir, mb = 512) {
  const f = path.join(dir, 'speedtest.tmp'), block = crypto.randomBytes(8 << 20); let h;
  try {
    h = await fs.promises.open(f, 'w'); const t = process.hrtime.bigint();
    for (let i = 0; i < mb / 8; i++) await h.write(block, 0, block.length, i * block.length);
    await h.sync(); return Math.round(mb / (Number(process.hrtime.bigint() - t) / 1e9));
  } finally { if (h) await h.close(); await fs.promises.rm(f, { force: true }); }
}
module.exports = { cpu, diskWrite };
