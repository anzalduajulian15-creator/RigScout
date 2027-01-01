// Your own page for each platform. PlayStation and Nintendo have no public way for an app to read an account, so there you type what you want to show. It stays on this PC.
const KIND = ['playstation', 'nintendo'], clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
// SW-1234-5678-9012, however it was typed.
const friendCode = (v) => { const d = String(v ?? '').replace(/^\s*sw/i, '').replace(/\D/g, ''); return d.length === 12 ? `SW-${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}` : null; };
module.exports = function makeHomes({ prefs, savePrefs, DEMO }) {
  const all = () => (prefs.homes ||= DEMO ? { playstation: { who: 'night_owl', games: ['Astro Bot', 'God of War Ragnar\u00f6k'] }, nintendo: { who: 'Owl', code: 'SW-0000-0000-0000', games: ['Mario Kart World'] } } : {}), view = () => Object.fromEntries(KIND.map((k) => [k, { who: '', code: '', games: [], ...(all()[k] || {}) }]));
  return { view, save(kind, x) { if (!KIND.includes(kind)) throw new Error('Unknown platform'); x = x || {}; const o = { who: clean(x.who, 40), games: [...new Set([].concat(x.games || []).map((g) => clean(g, 80)).filter(Boolean))].slice(0, 60) }; if (kind === 'nintendo' && x.code) { o.code = friendCode(x.code); if (!o.code) throw new Error('A friend code has 12 digits, such as SW-1234-5678-9012.'); } all()[kind] = o; savePrefs(); return view(); } };
};
module.exports.friendCode = friendCode;
