// Finds clips that Windows, NVIDIA, AMD and others already saved, and shows them in one place. Nothing is uploaded.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const KIND = /\.(mp4|webm|mkv|mov)$/i, FROM = [[/[\\/]captures[\\/]/i, 'Windows'], [/radeon relive|amd/i, 'AMD'], [/nvidia|shadowplay|\.dvr\./i, 'NVIDIA'], [/medal/i, 'Medal'], [/overwolf|outplayed/i, 'Overwolf'], [/obs/i, 'OBS'], [/steam/i, 'Steam']];
// "Halo Infinite 2026-12-30 21-04-11.mp4" and "Halo Infinite 2026.12.30 - 21.04.11.07.DVR.mp4" both start with the game.
const title = (f) => path.basename(f).replace(KIND, '').replace(/\.DVR$/i, '').replace(/[\s_-]*(replay[\s_-]*)?\d{4}[-._]\d{1,2}[-._]\d{1,2}.*$/i, '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 80) || 'Clip';
function find(roots, limit = 240) {
  const out = []; let looked = 0;
  const walk = (d, depth) => { let kids; try { kids = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const k of kids) { if (++looked > 20000) return; const f = path.join(d, k.name); if (k.isSymbolicLink()) continue; if (k.isDirectory()) { if (depth < 2) walk(f, depth + 1); } else if (k.isFile() && KIND.test(k.name)) { try { const s = fs.statSync(f); if (s.size > 5e4) out.push({ file: f, at: s.mtimeMs, mb: Math.round(s.size / 1e5) / 10 }); } catch { /* it went away */ } } } };
  for (const r of new Set(roots.filter(Boolean))) walk(r, 0);
  const seen = new Set(); return out.filter((x) => !seen.has(x.file) && seen.add(x.file)).sort((a, b) => b.at - a.at).slice(0, limit).map((x) => ({ ...x, id: crypto.createHash('sha1').update(x.file).digest('hex').slice(0, 20), name: title(x.file), from: (FROM.find(([r]) => r.test(x.file)) || [0, 'Videos'])[1] }));
}
// Answers one request from the player, with the part of the file it asked for.
function serve(file, range) {
  const size = fs.statSync(file).size, m = /^bytes=(\d*)-(\d*)$/.exec(range || ''), type = /\.webm$/i.test(file) ? 'video/webm' : 'video/mp4', { Readable } = require('stream'); let a = 0, b = size - 1;
  if (m) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else if (m[2]) a = Math.max(0, size - +m[2]); if (a > b) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } }); }
  return new Response(Readable.toWeb(fs.createReadStream(file, { start: a, end: b })), { status: m ? 206 : 200, headers: { 'Content-Type': type, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes', ...(m ? { 'Content-Range': `bytes ${a}-${b}/${size}` } : {}) } });
}
module.exports = { find, serve, title };
