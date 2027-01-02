// Opens a zip file with care: nothing may land outside its folder, no links, no tricks with names, and no tiny file that unpacks into a giant one.
const zlib = require('zlib');
const BAD = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
// A name is kept only when every part of it is an ordinary file or folder name on Windows.
function safe(name) {
  const n = String(name).replace(/\\/g, '/'); if (!n || n.length > 400 || n.startsWith('/') || /[\u0000-\u001f:*?"<>|]/.test(n)) return null;
  const p = n.split('/').filter((x, i, l) => x !== '' || i === l.length - 1); const body = n.endsWith('/') ? p.slice(0, -1) : p;
  return body.length && body.every((x) => x && x !== '.' && x !== '..' && !BAD.test(x) && !/[ .]$/.test(x)) ? body.join('/') : null;
}
function open(buf, { files = 6000, bytes = 1.5e9, each = 6e8 } = {}) {
  const no = () => { throw new Error('This file is damaged or not a real zip, so nothing was added.'); }; if (!Buffer.isBuffer(buf) || buf.length < 22) no();
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; } if (e < 0) no();
  const n = buf.readUInt16LE(e + 10); let at = buf.readUInt32LE(e + 16), total = 0; if (n === 0xffff || at === 0xffffffff || n > files) no(); const out = [], seen = new Set();
  // Newer tools write the three numbers as 64 bits into an extra field, even for small files. They must still make sense for this file.
  const wide = (size, packed, start, from, len) => {
    const v = [size, packed, start]; if (!v.includes(0xffffffff)) return v; const end = from + len; if (end > buf.length) no();
    for (let p = from; p + 4 <= end;) { const id = buf.readUInt16LE(p), l = buf.readUInt16LE(p + 2); let q = p + 4; if (q + l > end) no(); if (id === 1) { const stop = q + l; for (let k = 0; k < 3; k++) if (v[k] === 0xffffffff) { if (q + 8 > stop) no(); const big = buf.readBigUInt64LE(q); if (big > 0xfffffffen) no(); v[k] = Number(big); q += 8; } return v; } p = q + l; }
    return no();
  };
  for (let i = 0; i < n; i++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) no();
    const flags = buf.readUInt16LE(at + 8), how = buf.readUInt16LE(at + 10), crc = buf.readUInt32LE(at + 16), nl = buf.readUInt16LE(at + 28), xl = buf.readUInt16LE(at + 30), cl = buf.readUInt16LE(at + 32), attrs = buf.readUInt32LE(at + 38), mode = attrs >>> 16, type = mode & 0xf000, raw = buf.subarray(at + 46, at + 46 + nl).toString('utf8'), [size, packed, start] = wide(buf.readUInt32LE(at + 24), buf.readUInt32LE(at + 20), buf.readUInt32LE(at + 42), at + 46 + nl, xl); at += 46 + nl + xl + cl;
    // Links, junctions, pipes and devices are refused even when they pose as a folder. Only ordinary files and folders may be in here.
    if ((type !== 0 && type !== 0x8000 && type !== 0x4000) || attrs & 0x440) no();
    if (/[\\/]$/.test(raw)) continue; const name = safe(raw); if (!name || type === 0x4000 || flags & 1 || (how !== 0 && how !== 8)) no();
    const key = name.toLowerCase(); if (seen.has(key)) no(); seen.add(key); total += size; if (size > each || total > bytes || (size > 1e7 && size > packed * 1100)) no(); out.push({ name, size, packed, how, crc, start });
  }
  const read = (x) => {
    if (x.start + 30 > buf.length || buf.readUInt32LE(x.start) !== 0x04034b50) no(); const from = x.start + 30 + buf.readUInt16LE(x.start + 26) + buf.readUInt16LE(x.start + 28), part = buf.subarray(from, from + x.packed); if (part.length !== x.packed) no();
    let d; try { d = x.how === 0 ? part : zlib.inflateRawSync(part, { maxOutputLength: Math.max(1, x.size) }); } catch { no(); } if (d.length !== x.size || (zlib.crc32(d) >>> 0) !== x.crc) no(); return d;
  };
  return { files: out, read };
}
module.exports = { open, safe };
