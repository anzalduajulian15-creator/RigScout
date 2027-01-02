// Keeps games to the same age rating as RigWingman. RigWingman is for 13 and up, so anything rated higher stays hidden,
// with its pictures, until someone says they are 18 or older. Adults-only games are never shown at all.
const OLD = { e: 6, ec: 3, e10: 10, t: 13, m: 17, ao: 18 }, NAME = { e: 'Everyone', ec: 'Early childhood', e10: 'Everyone 10+', t: 'Teen', m: 'Mature 17+', ao: 'Adults only' };
const WHY = { 1: 'some nudity or sexual content', 2: 'strong violence or gore', 4: 'frequent nudity or sexual content', 5: 'mature themes' };
const LEWD = /\b(hentai|nsfw|porn\w*|sex\w*|nude\w*|nudity|erotic\w*|uncensored|futa\w*|milfs?|lewd|r18|18\+)(?![a-z])/i;
const PIC = /^https:\/\/[a-z0-9.-]+\.steamstatic\.com\/[\w./?=&-]{5,300}$/;
// Reads one game from Steam's store answer. level: 'teen' (fine for 13 and up), 'mature' (18 and up, by choice) or 'never'.
function grade(d) {
  const ids = [].concat((d.content_descriptors && d.content_descriptors.ids) || []).map(Number), r = d.ratings || {}, es = String((r.esrb && r.esrb.rating) || '').toLowerCase().replace(/[^a-z0-9]/g, ''), pe = parseInt(r.pegi && r.pegi.rating, 10), need = parseInt(d.required_age, 10) || 0;
  const age = OLD[es] ?? (pe > 0 ? pe : null), why = [2, 1, 4, 5].filter((i) => ids.includes(i)).map((i) => WHY[i]).slice(0, 2);
  const level = ids.includes(3) || es === 'ao' || LEWD.test(String(d.name || '')) ? 'never' : need >= 17 || ids.includes(4) || (age ? age > 13 : why.length > 0) ? 'mature' : 'teen';
  const head = String(d.header_image || ''); return { level, pic: level !== 'never' && PIC.test(head) ? head : null, label: NAME[es] || (pe > 0 ? `PEGI ${pe}` : need >= 17 ? `${need}+` : null), why: level === 'mature' ? why.join(' and ') : '', shots: ids.includes(4) || level === 'never' ? [] : [].concat(d.screenshots || []).map((s) => [String((s && s.path_thumbnail) || ''), String((s && s.path_full) || '')]).filter((p) => p.every((u) => PIC.test(u))).slice(0, 8) };
}
module.exports = function makeAges({ get, load, save, prefs, savePrefs, DEMO }) {
  const HALF = 182 * 864e5, KEEP = 45 * 864e5; let cache = null, late = null;
  const all = () => (cache ||= load('ages.json', {})), put = (id, d) => { const c = all(); c[id] = { at: Date.now(), ...grade(d) }; clearTimeout(late); late = setTimeout(() => { const k = Object.keys(c); if (k.length > 3000) for (const o of k.sort((a, b) => c[a].at - c[b].at).slice(0, k.length - 2500)) delete c[o]; save('ages.json', c); }, 400); late.unref?.(); return c[id]; };
  const minor = () => prefs().minorAt > Date.now() - HALF, grown = () => prefs().grown === true && !minor();
  async function one(id) { id = String(id); if (!/^[1-9]\d{0,9}$/.test(id)) return null; if (DEMO) return require('./lib/demo').age(id); const hit = all()[id]; if (hit && Date.now() - hit.at < KEEP) return hit; try { const j = await get(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=us&l=en`), d = j && j[id] && j[id].success && j[id].data; return d ? put(id, d) : hit || null; } catch { return hit || null; } }
  // Several at once, but never long: a game Steam has not answered for in time counts as not rated.
  async function many(ids) { const list = [...new Set(ids.filter(Boolean).map(String))], out = {}; let i = 0; const run = async () => { while (i < list.length) { const id = list[i++]; out[id] = await one(id); } }; await Promise.race([Promise.all([1, 2, 3, 4, 5, 6].map(run)), new Promise((r) => { setTimeout(r, 8000).unref?.(); })]); return out; }
  const see = (g, name = '') => (LEWD.test(name) || (g && g.level === 'never') ? 'never' : !g ? (minor() ? 'mature' : 'unrated') : g.level === 'mature' && !grown() ? 'mature' : 'ok');
  return {
    one, many, see, learn: (id, d) => { if (!DEMO) put(String(id), d); }, known: (id) => (DEMO ? require('./lib/demo').age(String(id)) : all()[String(id)] || null),
    state: () => ({ on: grown(), minor: minor() }), off() { prefs().grown = false; savePrefs(); return { on: false, minor: minor() }; },
    // The birth date is only used for this sum and is not saved. An answer under 18 stands for half a year.
    on(y, m) { const now = new Date(); y = +y; m = +m; if (minor()) throw new Error('These games are for people 18 and older.'); if (!(y > 1900 && y <= now.getFullYear()) || !(m >= 1 && m <= 12)) throw new Error('Enter your birth month and year.'); if ((now.getFullYear() - y) * 12 + now.getMonth() + 1 - m <= 18 * 12) { this.young(); throw new Error('These games are for people 18 and older.'); } prefs().grown = true; savePrefs(); return { on: true, minor: false }; },
    // Streams to friends are for adults. Saying so here does not switch on games rated for adults.
    adult: () => !minor() && (prefs().adult === true || prefs().grown === true), adultOn(y, m) { if (minor()) throw new Error('Streaming is for people 18 and older.'); const was = prefs().grown === true; try { this.on(y, m); } catch (e) { throw new Error(/birth/.test(e.message) ? e.message : 'Streaming is for people 18 and older.'); } prefs().grown = was; prefs().adult = true; savePrefs(); return true; },
    young() { prefs().minorAt = Date.now(); prefs().grown = false; prefs().adult = false; savePrefs(); },
    async pics(id) { const g = await one(id), s = see(g); return { see: s, label: g && g.label, why: g && g.why, shots: s === 'ok' ? g.shots : [], minor: minor() }; },
  };
};
module.exports.grade = grade;
