// Someone asks in Spanish: the question becomes English, Wingman answers as always with the same checks, and the answer goes back in Spanish.
const T = require('./tongue');
// Without the full brain there is no translator. This is said in the person's own language. Written here once, for the biggest ones.
const SORRY = { es: 'Sin el cerebro completo solo entiendo inglés. Pulsa «Get it» arriba: es gratis y funciona en tu PC. Después puedes preguntarme en español.', pt: 'Sem o cérebro completo eu só entendo inglês. Clique em "Get it" acima: é grátis e funciona no seu PC. Depois você pode me perguntar em português.', fr: 'Sans le cerveau complet, je ne comprends que l\'anglais. Clique sur « Get it » en haut : c\'est gratuit et ça marche sur ton PC. Ensuite tu peux me parler en français.', de: 'Ohne das volle Gehirn verstehe ich nur Englisch. Drück oben auf „Get it“: Es ist kostenlos und läuft auf deinem PC. Danach kannst du mich auf Deutsch fragen.', it: 'Senza il cervello completo capisco solo l\'inglese. Premi "Get it" in alto: è gratis e funziona sul tuo PC. Poi puoi chiedermi in italiano.' };
// Every line a person reads, with a way to put the new one in its place.
function lines(r) {
  const out = [], take = (o, k) => { if (typeof o[k] === 'string' && o[k].trim()) out.push([o[k], (v) => { o[k] = v; }]); };
  for (const x of r.parts) { if (x.k === 'p' || x.k === 'note') take(x, 'text'); else if (x.k === 'list') x.items.forEach((_, i) => take(x.items, i)); else if (x.k === 'job') take(x, 'press'); else if (x.k === 'rows') x.rows.forEach((w) => w.forEach((_, i) => take(w, i))); else if (x.k === 'step') { take(x, 'title'); take(x, 'why'); x.steps.forEach((_, i) => take(x.steps, i)); } } return out;
}
// A few lines at once, so the words around them help. If the count does not match, each line goes on its own.
async function home(r, to, ask) {
  r = structuredClone(r); const l = lines(r); let i = 0;
  while (i < l.length) { const g = []; let n = 0; while (i + g.length < l.length && g.length < 6 && (n += l[i + g.length][0].length) < 420) g.push(l[i + g.length]); if (!g.length) g.push(l[i]); i += g.length; let got = null; if (g.length > 1) { const src = g.map(([t]) => t.replace(/\s*\n\s*/g, ' ')).join('\n'), out = T.tidy(await ask(T.words(src, to), { system: T.SYSTEM, cool: true, max: 90 + n * 2 }), src).split(/\n+/).filter((x) => x.trim()); if (out.length === g.length) got = out; } for (const [k, [t, put]] of g.entries()) put(got ? got[k].trim() : await T.translate(t, to, ask)); }
  return r;
}
// The brain's own gate looked at the English words, so nothing it refused can come back through the translation.
async function talk(text, { ask, answer }) { const from = T.guess(text); if (!from || from === 'en') return null; const en = await T.translate(String(text).slice(0, 400), 'en', ask), r = await answer(en); if (!r.parts) return r; return { ...(await home(r, from, ask)), lang: from, chips: [], q: r.q ? en : undefined, ...(r.go ? { go: r.go } : {}), ...(r.look ? { look: r.look } : {}) }; }
const alone = (text) => { const g = T.guess(text); return g && g !== 'en' && SORRY[g] ? { parts: [{ k: 'p', text: SORRY[g] }], chips: [], lang: g } : null; };
module.exports = { talk, home, lines, alone };
