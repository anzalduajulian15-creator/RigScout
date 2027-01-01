// Puts answers in order for one question. Pure sums, shared by the app and the website.
const D = 384;
const low = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, ' ').trim(), slug = (t) => low(t).replace(/['\u2122\u00ae]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Ids that start with ~ are sentences out of the answers. Only Ask Wingman looks at those, because they are about the answer and not the question.
function order(s, q, deep) {
  const best = {}, said = {}; for (let i = 0; i < s.ids.length; i++) { const inside = s.ids[i][0] === '~'; if (inside && !deep) continue; let d = 0, n = 0; for (let j = 0; j < D; j++) { const y = s.v[i * D + j]; d += q[j] * y; n += y * y; } if (inside) { const id = s.ids[i].slice(1); said[id] = Math.max(said[id] || 0, d / Math.sqrt(n)); } else (best[s.ids[i]] ||= []).push(d / Math.sqrt(n)); }
  return Object.entries(best).map(([id, a]) => { a.sort((x, y) => y - x); return [id, Math.max(a[0] * .7 + (a[1] ?? a[0]) * .3, (said[id] || 0) * .97)]; }).sort((a, b) => b[1] - a[1]);
}
// Rare words count for more. "encoder" says more than "card".
const stems = (t) => [...new Set(slug(t).split(' ').filter((w) => w.length > 1).map((w) => (w.length > 4 ? w.replace(/(ing|ers?|ed|es|s)$/, '') : w)))];
// docs: [[id, text], ...]. Give it once, use it for every question.
function wordsOf(docs) { const d = Object.fromEntries(docs.map(([id, t]) => [id, new Set(stems(t))])), n = {}; for (const s of Object.values(d)) for (const w of s) n[w] = (n[w] || 0) + 1; return { d, n, all: docs.length }; }
function byWords(W, ranked, text) {
  const w = stems(text).map((x) => [x, W.n[x] ? Math.log(1 + W.all / W.n[x]) : 3]), sum = w.reduce((a, [, v]) => a + v, 0) || 1;
  return ranked.map(([id, v]) => [id, W.d[id] ? v + .1 * w.reduce((a, [x, k]) => a + (W.d[id].has(x) ? k : 0), 0) / sum : v]).sort((a, b) => b[1] - a[1]);
}
module.exports = { order, stems, wordsOf, byWords, low, slug };
