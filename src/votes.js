// Thumbs under Wingman's answers. They stay on this PC. A thumbs down can be sent, but only after the person has read the exact words and pressed Send.
const { clean } = require('./lib/slips'), { slug } = require('./lib/rank'); const KEEP = 200, ID = /^[?!]?[a-z0-9-]{1,40}$/i;
// Names, addresses, numbers and links are taken out of a question before it is even written down.
const scrub = (t) => clean(String(t || '').slice(0, 1000)).replace(/\b(my name is|i am called|this is)\s+[\p{L}'-]+(\s+\p{Lu}[\p{L}'-]+)?/giu, '$1 (name)').replace(/(^|\s)@[\w.]{2,}/g, '$1(name)').replace(/\+?\d[\d ().-]{7,}\d/g, '(number)').replace(/\b\d{1,5}\s+(?:[A-Z][\w.]*\s+){1,3}(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|boulevard|blvd)\b\.?/gi, '(address)').replace(/\s+/g, ' ').trim().slice(0, 240);
module.exports = ({ load, save, prefs, version, windows, post, title = () => null }) => {
  let list = (load() || []).filter((x) => x && typeof x.q === 'string').slice(-KEEP); const keep = () => save(list), may = () => prefs.slips !== 'never', from9 = (id) => (ID.test(String(id || '')) ? String(id) : ''), same = (q, from) => (x) => x.from === from && slug(x.q) === slug(q);
  const line = (words, name) => `Question: ${words}${name ? ` | Answer: ${name}` : ''}`.slice(0, 390), named = (from) => (from ? String(title(from) || '').slice(0, 110) : '');
  const view = () => ({ up: list.filter((x) => x.up).length, down: list.filter((x) => !x.up).length, list: list.filter((x) => !x.up).slice(-50).reverse().map(({ q, from, sent }) => ({ q, name: named(from), sent: !!sent })) });
  function add(q, from, up) { const words = scrub(q); from = from9(from); if (!words) throw new Error('There is no question to rate.'); list = [...list.filter((x) => !same(words, from)(x)), { q: words, from, up: up === true, when: Date.now() }].slice(-KEEP); keep(); return { up: up === true, words, name: named(from), ask: up !== true && may(), version, windows }; }
  async function send(q, from) { if (!may()) throw new Error('Sending is turned off in Settings, under Problem reports.'); const words = scrub(q); from = from9(from); if (words.length < 4) throw new Error('Write the question first.'); await post({ p_version: version, p_place: 'Wingman', p_what: line(words, named(from)), p_windows: windows, p_times: 1 }); const x = list.find((y) => y.from === from && !y.up && !y.sent); if (x) { x.sent = true; keep(); } return true; }
  const down = (q, from) => { const s = scrub(q); return list.some((x) => !x.up && same(s, from9(from))(x)); };
  return { add, send, view, down, drop: () => { list = []; keep(); return view(); } };
};
Object.assign(module.exports, { scrub });
