const tcp = require('net'), dns = require('dns').promises, https = require('https'), crypto = require('crypto');
const { pingStats, median } = require('./netjudge');
const HOST = 'speed.cloudflare.com';
// Data centers in the regions where many online games run their servers.
const REGIONS = [['US East', 'us-east-1'], ['US Central', 'us-east-2'], ['US West', 'us-west-2'], ['Europe', 'eu-central-1'], ['UK', 'eu-west-2'], ['Brazil', 'sa-east-1'], ['Japan', 'ap-northeast-1'], ['Singapore', 'ap-southeast-1'], ['Australia', 'ap-southeast-2']];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Time to open a connection, which takes one round trip.
function knock(ip, port = 443, timeout = 1500) {
  return new Promise((ok) => {
    const t = process.hrtime.bigint(), s = tcp.connect({ host: ip, port }), end = (v) => { s.destroy(); ok(v); };
    s.setTimeout(timeout, () => end(null)); s.once('connect', () => end(Number(process.hrtime.bigint() - t) / 1e6)); s.once('error', () => end(null));
  });
}
async function knocks(ip, n, gap = 60) { const out = []; for (let i = 0; i < n; i++) { out.push(await knock(ip)); await wait(gap); } return out; }
async function regions() {
  return Promise.all(REGIONS.map(async ([name, id]) => { try { const { address } = await dns.lookup(`dynamodb.${id}.amazonaws.com`, { family: 4 }); const v = (await knocks(address, 5, 120)).filter((x) => x != null); return { name, ping: v.length ? Math.round(median(v)) : null }; } catch { return { name, ping: null }; } }));
}
// Runs several transfers at once, skips the slow start, and stops by time or data, whichever comes first.
async function transfer(up, { ms, cap, streams, onSpeed }) {
  const agent = new https.Agent({ keepAlive: true, maxSockets: streams }), open = new Set(), marks = []; let bytes = 0, done = false, failed = null; const from = Date.now(), chunk = up ? crypto.randomBytes(1 << 16) : null;
  const one = () => new Promise((ok) => {
    const size = up ? 8e6 : 25e6, req = https.request({ host: HOST, path: up ? '/__up' : `/__down?bytes=${size}`, method: up ? 'POST' : 'GET', agent, headers: up ? { 'Content-Length': size, 'Content-Type': 'application/octet-stream' } : {} }, (res) => {
      if (res.statusCode !== 200) { failed = `HTTP ${res.statusCode}`; res.resume(); ok(false); return; }
      res.on('data', (d) => { if (!up) bytes += d.length; }); res.on('end', () => ok(true)); res.on('error', () => ok(false));
    });
    open.add(req); req.setTimeout(12000, () => req.destroy()); req.on('error', (e) => { if (!done) failed = e.code || e.message; ok(false); }); req.on('close', () => { open.delete(req); ok(true); });
    if (!up) return req.end();
    let sent = 0; const push = () => { while (sent < size && !done) { const n = Math.min(chunk.length, size - sent); sent += n; if (!req.write(n === chunk.length ? chunk : chunk.subarray(0, n), () => { bytes += n; })) { req.once('drain', push); return; } } if (sent >= size) req.end(); }; push();
  });
  const lane = async () => { let bad = 0; while (!done && bad < 2) if (!(await one())) bad++; };
  const lanes = Array.from({ length: streams }, lane), timer = setInterval(() => { marks.push([Date.now(), bytes]); const a = marks[Math.max(0, marks.length - 6)], b = marks[marks.length - 1]; if (b[0] > a[0] && onSpeed) onSpeed(((b[1] - a[1]) * 8) / (b[0] - a[0]) / 1000); }, 200);
  while (Date.now() - from < ms && bytes < cap) { await wait(50); if (!open.size && failed) break; }
  marks.push([Date.now(), bytes]); done = true; clearInterval(timer); for (const r of open) r.destroy(); agent.destroy(); await Promise.race([Promise.all(lanes), wait(500)]);
  const end = marks[marks.length - 1], start = marks.find((m) => m[0] - from > Math.min(1500, (end[0] - from) * 0.3)) || [from, 0];
  if (bytes < 50000 || end[0] <= start[0]) throw new Error(failed || 'No data arrived');
  return { mbps: ((end[1] - start[1]) * 8) / (end[0] - start[0]) / 1000, bytes };
}
// local() describes the connection and pings the router. It is passed in because it needs Windows.
async function test({ local, onStep }) {
  const step = (name, value) => onStep && onStep({ name, value }); const notes = [];
  step('ping'); const l = await local().catch((e) => { notes.push(e.message); return {}; });
  let i = pingStats(l.internet), viaKnock = false;
  // Some networks block ordinary pings. Then measure by opening connections, which cannot show lost data.
  if (i.ping == null) { i = pingStats(await knocks('1.1.1.1', 15)); viaKnock = true; if (i.loss < 100) i.loss = null; }
  // Many routers and providers throw away pings when a few come close together. Real lost data also slows down new connections, which then wait a full second, so those are counted before anyone is told to call their provider.
  let seenLoss = null; if (!viaKnock && i.loss > 1 && i.loss < 100) { const c = [...await knocks('1.1.1.1', 15, 90), ...await knocks('8.8.8.8', 15, 90)], bad = c.filter((v) => v == null || v > Math.max(700, (i.ping || 0) * 4)).length; seenLoss = Math.round(bad / c.length * 1000) / 10; if (seenLoss < i.loss) { notes.push('Pings are limited on this network.'); i = { ...i, loss: seenLoss }; } }
  const r = pingStats(l.router), out = { at: Date.now(), type: l.type || null, linkMbps: l.linkMbps || null, vpn: !!l.vpn, signal: l.signal ?? null, band: l.band || null, wifiHidden: !!l.wifiHidden, routerPing: r.ping, routerJitter: r.jitter, routerLoss: r.loss === 100 ? null : r.loss, ping: i.ping, jitter: i.jitter, loss: i.loss, viaKnock, down: null, up: null, loadedPing: null, used: 0 };
  step('regions'); out.regions = await regions(); const seen = out.regions.map((x) => x.ping).filter((x) => x != null); out.gamePing = seen.length ? Math.min(...seen) : null;
  if (out.ping == null && out.gamePing == null) return { ...out, notes };
  const busy = []; let going = true; const idle = median((await knocks('1.1.1.1', 5)).filter((x) => x != null));
  try { step('down', 0); const watch = (async () => { await wait(1500); while (going) { const v = await knock('1.1.1.1'); if (v != null) busy.push(v); await wait(180); } })(); const d = await transfer(false, { ms: 9000, cap: 420e6, streams: 6, onSpeed: (v) => step('down', v) }); going = false; await watch; out.down = d.mbps; out.used += d.bytes; } catch (e) { going = false; notes.push('Download: ' + e.message); }
  // Same method before and during the download, so the difference is fair.
  if (busy.length > 4 && idle != null) out.loadedPing = Math.max(out.ping ?? idle, (out.ping ?? idle) + median(busy) - idle);
  try { step('up', 0); const u = await transfer(true, { ms: 7000, cap: 170e6, streams: 4, onSpeed: (v) => step('up', v) }); out.up = u.mbps; out.used += u.bytes; } catch (e) { notes.push('Upload: ' + e.message); }
  return { ...out, notes };
}
module.exports = { test, knock, regions, REGIONS };
