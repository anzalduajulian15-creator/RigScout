// Reads what a sentence means. A small language model (bge-small, MIT license) written out in plain JavaScript: no internet, no
// graphics card, and no outside program to start. It only turns words into numbers, so it cannot run or change anything.
// This part needs nothing from the PC around it, so the website runs the very same lines.
const D = 384, HEADS = 12, LAYERS = 12, MAX = 64;
// Takes the bytes of the model file.
function parse(u8) {
  const see = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), say = (a, b) => new TextDecoder().decode(u8.subarray(a, b)), n = see.getUint32(4, true); if (say(0, 4) !== 'RWM1') throw new Error('The meaning model is damaged'); const { t, v } = JSON.parse(say(8, 8 + n)), at = u8.byteOffset + 8 + n;
  const buf = at % 4 ? u8.buffer.slice(at, u8.byteOffset + u8.length) : u8.buffer, o = at % 4 ? 0 : at, T = {};
  for (const [k, x] of Object.entries(t)) { const size = x.s.reduce((a, c) => a * c, 1); T[k] = x.f !== undefined ? { f: new Float32Array(buf, o + x.f, size) } : { q: new Int8Array(buf, o + x.q, size), k: new Float32Array(buf, o + x.k, x.s[0]), r: x.s[0], c: x.s[1] }; }
  return { T, vocab: new Map(v.map((w, i) => [w, i])) };
}
function tokens(text, vocab) {
  const words = String(text).slice(0, 400).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").match(/[a-z0-9]+|[^\sa-z0-9]/g) || [], out = [101];
  for (const w of words) { const got = []; let i = 0; while (i < w.length) { let j = w.length, id; for (; j > i; j--) { id = vocab.get((i ? '##' : '') + w.slice(i, j)); if (id !== undefined) break; } if (id === undefined) { got.length = 0; got.push(100); break; } got.push(id); i = j; } out.push(...got); if (out.length >= MAX - 1) break; }
  out.length = Math.min(out.length, MAX - 1); out.push(102); return out;
}
// y = W x + b for every word
function lin(m, bias, x, n) { const { q, k, r, c } = m, y = new Float32Array(n * r); for (let t = 0; t < n; t++) { const o = t * c; for (let i = 0; i < r; i++) { let s = 0; const a = i * c; for (let j = 0; j < c; j += 4) s += q[a + j] * x[o + j] + q[a + j + 1] * x[o + j + 1] + q[a + j + 2] * x[o + j + 2] + q[a + j + 3] * x[o + j + 3]; y[t * r + i] = s * k[i] + bias.f[i]; } } return y; }
function norm(x, n, w, b) { for (let t = 0; t < n; t++) { const o = t * D; let m = 0, v = 0; for (let i = 0; i < D; i++) m += x[o + i]; m /= D; for (let i = 0; i < D; i++) { const d = x[o + i] - m; v += d * d; } v = 1 / Math.sqrt(v / D + 1e-12); for (let i = 0; i < D; i++) x[o + i] = (x[o + i] - m) * v * w.f[i] + b.f[i]; } return x; }
const erf = (x) => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
function* layers({ T, vocab }, text) {
  const ids = tokens(text, vocab), n = ids.length, W = T['embeddings.word_embeddings.weight'], P = T['embeddings.position_embeddings.weight'], S = T['embeddings.token_type_embeddings.weight'].f; let x = new Float32Array(n * D);
  for (let t = 0; t < n; t++) for (let i = 0; i < D; i++) x[t * D + i] = W.q[ids[t] * D + i] * W.k[ids[t]] + P.q[t * D + i] * P.k[t] + S[i];
  norm(x, n, T['embeddings.LayerNorm.weight'], T['embeddings.LayerNorm.bias']); const hd = D / HEADS;
  for (let l = 0; l < LAYERS; l++) {
    const g = (k) => T[`encoder.layer.${l}.${k}`], f = (k, y) => lin(g(k + '.weight'), g(k + '.bias'), y, n), q = f('attention.self.query', x), k = f('attention.self.key', x), v = f('attention.self.value', x), z = new Float32Array(n * D), a = new Float64Array(n);
    for (let h = 0; h < HEADS; h++) for (let t = 0; t < n; t++) { let top = -Infinity, sum = 0; const o = t * D + h * hd; for (let u = 0; u < n; u++) { let s = 0; const p = u * D + h * hd; for (let i = 0; i < hd; i++) s += q[o + i] * k[p + i]; a[u] = s / Math.sqrt(hd); if (a[u] > top) top = a[u]; } for (let u = 0; u < n; u++) sum += a[u] = Math.exp(a[u] - top); for (let u = 0; u < n; u++) { const w = a[u] / sum, p = u * D + h * hd; for (let i = 0; i < hd; i++) z[o + i] += w * v[p + i]; } }
    const s1 = f('attention.output.dense', z); for (let i = 0; i < s1.length; i++) s1[i] += x[i]; norm(s1, n, g('attention.output.LayerNorm.weight'), g('attention.output.LayerNorm.bias'));
    const m = f('intermediate.dense', s1); for (let i = 0; i < m.length; i++) m[i] *= .5 * (1 + erf(m[i] / Math.SQRT2)); x = f('output.dense', m); for (let i = 0; i < x.length; i++) x[i] += s1[i]; norm(x, n, g('output.LayerNorm.weight'), g('output.LayerNorm.bias')); yield;
  }
  const e = x.slice(0, D); let s = 0; for (const y of e) s += y * y; s = 1 / Math.sqrt(s); return e.map((y) => y * s);
}
const embed = (m, text) => { const g = layers(m, text); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
// The phrases with their meanings, from the bytes of says.bin.
const phrasesOf = (u8) => { const n = new DataView(u8.buffer, u8.byteOffset, 4).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + n))); return { ids: h.ids, v: new Int8Array(u8.buffer, u8.byteOffset + 4 + n, u8.length - 4 - n), stamp: h.stamp }; };
module.exports = { parse, phrasesOf, embed, layers, tokens, D };
