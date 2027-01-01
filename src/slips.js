// Notes about errors stay on this PC until the person says yes. Ask, always or never: one setting.
const { note, sign } = require('./lib/slips'); const KEEP = 20, WAYS = ['ask', 'always', 'never'];
module.exports = ({ load, save, prefs, savePrefs, version, windows, post, tell = () => {} }) => {
  let list = (load() || []).filter((x) => x && x.sign && x.what).slice(-KEEP), busy = false; const way = () => (WAYS.includes(prefs.slips) ? prefs.slips : 'ask'), keep = () => save(list);
  const view = () => ({ way: way(), list: list.filter((x) => !x.sent).map(({ where, what, at, n, when }) => ({ where, what, at, n, when })), sent: list.filter((x) => x.sent).length, version, windows });
  function add(where, e) { if (way() === 'never') return; const x = note(where, e), s = sign(x), old = list.find((y) => y.sign === s && y.version === version); if (old) { old.n++; old.when = Date.now(); } else list = [...list, { ...x, sign: s, version, n: 1, when: Date.now(), sent: false }].slice(-KEEP); keep(); tell(view()); if (way() === 'always') send().catch(() => {}); }
  async function send() { if (busy) return view(); busy = true; try { for (const x of list.filter((y) => !y.sent)) { await post({ p_version: x.version, p_place: x.where, p_what: x.at ? `${x.what} [${x.at}]` : x.what, p_windows: windows, p_times: Math.min(99, x.n) }); x.sent = true; keep(); } } finally { busy = false; tell(view()); } return view(); }
  const drop = () => { list = list.filter((x) => x.sent); keep(); tell(view()); return view(); };
  const choose = (w) => { if (!WAYS.includes(w)) throw new Error('Unknown choice'); prefs.slips = w; savePrefs(); if (w === 'never') { list = []; keep(); } tell(view()); if (w === 'always') send().catch(() => {}); return view(); };
  return { add, send, drop, choose, view };
};
