// One list of everything RigWingman changed on this PC, newest first, and a way back for each where Windows has one.
// An undo can only be one of the kinds in `ways`, with values that were written down when the change was made.
const KEEP = 200;
module.exports = ({ load, save, ways, tell = () => {} }) => {
  let list = (load() || []).filter((x) => x && x.id && x.what).slice(-KEEP), seq = list.reduce((a, x) => Math.max(a, x.id), 0), busy = null;
  const view = () => list.slice().reverse().map(({ id, at, what, note, back, undone }) => ({ id, at, what, note: note || null, can: !!back && !undone && Object.hasOwn(ways, back.way), undone: undone || null })), keep = () => { save(list); tell(view()); };
  function add(what, { back = null, note = null, key = null } = {}) {
    // The same switch moved again is the same line with the newest state, so the first value is never lost.
    const last = key && list.findLast((x) => x.key === key && !x.undone); if (last && last.back && back && JSON.stringify(last.to) === JSON.stringify(back.was)) { last.what = what; last.at = Date.now(); last.to = back.to; if (JSON.stringify(last.to) === JSON.stringify(last.back.was)) list = list.filter((x) => x !== last); keep(); return; }
    list = [...list, { id: ++seq, at: Date.now(), what: String(what).slice(0, 160), note, key, back, to: back ? back.to : null }].slice(-KEEP); keep();
  }
  async function undo(id) {
    const x = list.find((y) => y.id === +id); if (!x) throw new Error('That line is gone.'); if (x.undone) throw new Error('That is already undone.'); if (!x.back || !Object.hasOwn(ways, x.back.way)) throw new Error(x.note || 'This cannot be undone.'); if (busy) throw new Error('One at a time. Wait for the last one to finish.');
    busy = x.id; try { await ways[x.back.way](x.back.was, x.back); x.undone = Date.now(); keep(); } finally { busy = null; } return view();
  }
  return { add, undo, view, clear() { list = []; keep(); return view(); } };
};
