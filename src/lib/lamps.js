'use strict';
// Speaks to keyboards and mice that follow the open HID LampArray standard, the one behind Windows Dynamic Lighting.
(function (root) {
  const U = { control: 0x00590070, auto: 0x00590071, range: 0x00590060, flags: 0x00590055, from: 0x00590061, to: 0x00590062, r: 0x00590051, g: 0x00590052, b: 0x00590053, i: 0x00590054, attrs: 0x00590002, count: 0x00590003 };
  const usagesOf = (it) => (it.usages && it.usages.length ? it.usages : it.usageMinimum != null && it.usageMaximum != null ? Array.from({ length: Math.min(64, it.usageMaximum - it.usageMinimum + 1) }, (_, n) => it.usageMinimum + n) : []);
  // Works out where each value sits inside a report, in bits.
  function layout(rep) { const f = []; let at = 0; for (const it of rep.items || []) { const u = usagesOf(it); for (let n = 0; n < (it.reportCount || 0); n++) { f.push({ use: it.isConstant ? 0 : u[Math.min(n, u.length - 1)] || 0, at, size: it.reportSize || 0 }); at += it.reportSize || 0; } } return { fields: f, bytes: Math.ceil(at / 8) }; }
  function find(collections, want) { const walk = (cs) => { for (const c of cs || []) { for (const r of c.featureReports || []) { const l = layout(r); if (l.fields.some((x) => x.use === want)) return { id: r.reportId || 0, ...l }; } const d = walk(c.children); if (d) return d; } return null; }; return walk(collections); }
  function pack(rep, values) { const b = new Uint8Array(rep.bytes); for (const f of rep.fields) { let v = values[f.use]; if (v === undefined) continue; v = Math.max(0, Math.round(v)); for (let n = 0; n < f.size && n < 32; n++) if ((v >>> n) & 1) b[(f.at + n) >> 3] |= 1 << ((f.at + n) & 7); } return b; }
  function read(rep, bytes, use) { const f = rep.fields.find((x) => x.use === use); if (!f) return null; let v = 0; for (let n = 0; n < f.size && n < 31; n++) if (bytes[(f.at + n) >> 3] & (1 << ((f.at + n) & 7))) v |= 1 << n; return v; }
  const hsl = (h, s = 1, l = .5) => { const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  const hex = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : [79, 224, 255]; };
  // The colour for this moment. Changes are slow on purpose: nothing here ever flashes.
  function colour(mode, base, t, temp) { const [r, g, b] = hex(base); if (mode === 'breathe') { const k = .25 + .75 * (.5 + .5 * Math.sin(t / 1600)); return [r * k, g * k, b * k].map(Math.round); } if (mode === 'cycle') return hsl((t / 90) % 360); if (mode === 'heat') { const x = temp == null ? 0 : Math.max(0, Math.min(1, (temp - 40) / 50)); return hsl(170 - 170 * x); } return [r, g, b]; }
  const api = { U, layout, find, pack, read, colour, hsl }; if (typeof module === 'object' && module.exports) module.exports = api; else root.Lamps = api;
})(typeof window === 'object' ? window : globalThis);
