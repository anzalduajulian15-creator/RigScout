// The full brain of Ask Wingman: a language model that is downloaded once, checked, and then runs on this PC without internet.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), B = require('./lib/brain');
// Each file is pinned to one exact version and its SHA-256 fingerprint, so a changed file is never used.
const MODELS = require('./data/brains');
const BIG = 1024 ** 3, QUIET = 10 * 6e4;

module.exports = ({ rules, dir, fetch, fork, send = () => {}, prefs, savePrefs = () => {}, note = () => {}, space = async () => Infinity, memGB = 16, models = MODELS, patience = 45000, think = 180000, tries = 6, pause = 3000 }, inGame = false) => {
  const P = () => (prefs.brain ||= {}), fileOf = (m) => path.join(dir, m.file), partOf = (m) => fileOf(m) + '.part'; let job = null, run = null, idle = null, seq = 0, playing = inGame, err = null;
  const size = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
  // A file counts only if this app checked its fingerprint after the download and its size still fits.
  const have = (m) => !!m && P().checked === m.sha256 && size(fileOf(m)) === m.bytes, mine = () => models.find(have) || null, pick = () => models.find((m) => memGB >= m.needGB) || null;
  const state = () => { const m = mine(), want = m || pick(); return { has: !!m, on: !!m && P().off !== true, name: want ? want.name : null, maker: want ? want.maker : null, licence: want ? want.licence : null, gb: want ? want.bytes / 1e9 : null, fits: !!want, got: job ? job.got / want.bytes : want ? size(partOf(want)) / want.bytes : 0, busy: !!job, step: job ? job.step : null, error: err, awake: !!(run && run.ready), gpu: run ? run.gpu : P().gpu, playing, held }; };
  const tell = () => send('brain', state());

  const BROKE = /abort|terminated|network|fetch|ERR_|ECONN|socket|silent|stopped early/i;
  async function pull(m, part, me, at) {
    const line = new AbortController(), end = () => line.abort(); me.stop.signal.addEventListener('abort', end); let quiet = false, clock = null; const alive = () => { clearTimeout(clock); clock = setTimeout(() => { quiet = true; line.abort(); }, patience); };
    try {
      alive(); note(m.url, 'Download the full Wingman brain'); const r = await fetch(m.url, { headers: at ? { Range: `bytes=${at}-` } : {}, signal: line.signal }); const host = new URL(r.url || m.url).hostname;
      if (!/^https:/.test(r.url || m.url) || !/(^|\.)(huggingface\.co|hf\.co)$/.test(host)) throw new Error('The download came from an unexpected place, so it was stopped.'); if (!(r.status === 200 || r.status === 206)) throw new Error(`The download did not start (${r.status}). Try again later.`);
      if (at && r.status !== 206) at = 0; me.got = at; const out = fs.openSync(part, at ? 'a' : 'w'); let told = 0;
      try { const rd = r.body.getReader(), cut = new Promise((_, no) => line.signal.addEventListener('abort', () => no(new Error('aborted')))); cut.catch(() => {}); for (;;) { const { done, value } = await Promise.race([rd.read(), cut]); if (done) break; alive(); if (me.got + value.length > m.bytes) { me.stop.abort(); throw new Error('The file is larger than it should be, so it was stopped.'); } fs.writeSync(out, value); me.got += value.length; if (Date.now() - told > 400) { told = Date.now(); tell(); } } } finally { fs.closeSync(out); }
      if (me.got !== m.bytes) throw new Error('The download stopped early. Press the button to go on where it left off.');
    } catch (e) { throw quiet ? new Error('The line went silent.') : e; } finally { clearTimeout(clock); me.stop.signal.removeEventListener('abort', end); }
  }

  async function get() {
    if (job) return state(); const m = pick(); if (!m) throw new Error('This PC has too little memory for the full brain. Wingman still works with its checked answers.'); if (have(m)) return state();
    const part = partOf(m); fs.mkdirSync(dir, { recursive: true }); let at = size(part); if (at > m.bytes) { fs.rmSync(part, { force: true }); at = 0; }
    if (await space() < m.bytes - at + 3 * BIG) throw new Error(`The full brain needs ${Math.ceil(m.bytes / 1e9) + 3} GB of free space. Free some up and try again.`);
    err = null; const me = job = { got: at, step: 'download', stop: new AbortController() }; tell();
    (async () => {
      try {
        // A silent or broken line is dialed again by itself and goes on where it stopped. Only a person's Stop, or a wrong file, ends it at once.
        for (let bad = 0; (at = size(part)) < m.bytes;) {
          const from = at; try { await pull(m, part, me, at); } catch (e) { if (me.stop.signal.aborted || !BROKE.test(e.message)) throw e; if (size(part) > from + 1e7) bad = 0; if (++bad > tries) throw e; await new Promise((r) => setTimeout(r, pause * bad)); if (me.stop.signal.aborted) throw e; }
        }
        me.step = 'check'; tell(); const h = crypto.createHash('sha256'); for await (const c of fs.createReadStream(part, { highWaterMark: 1 << 22 })) { if (me.stop.signal.aborted) throw new Error('Stopped.'); h.update(c); }
        if (h.digest('hex') !== m.sha256) { fs.rmSync(part, { force: true }); throw new Error('The file did not match its fingerprint, so it was deleted. Please try again.'); }
        fs.renameSync(part, fileOf(m)); P().checked = m.sha256; delete P().off; savePrefs();
      } catch (e) { err = me.stop.signal.aborted && !/larger|unexpected/.test(e.message) ? null : /abort|terminated|network|fetch|ERR_|ECONN|socket|silent/i.test(e.message) ? 'The connection broke. Press the button to go on where it left off.' : e.message; }
      job = null; tell(); if (!err && mine() && !playing) wake().catch(() => {}); goOn();
    })(); return state();
  }
  const stopGet = () => { held = false; if (job) job.stop.abort(); return state(); };
  // A download also waits while you play, so it cannot slow the game or its connection. It goes on by itself afterwards.
  let held = false; const goOn = () => { if (held && !playing && !job) { held = false; get().catch(() => {}); } };
  function sleep() { clearTimeout(idle); const r = run; run = null; if (r) { for (const x of r.wait.values()) x.no(new Error('The brain went to sleep.')); r.wait.clear(); try { r.p.kill(); } catch { /* already gone */ } tell(); } }
  // Windows keeps a file busy for a moment after the process that read it has ended, so this tries for a while.
  async function remove() {
    stopGet(); sleep(); sure = false; delete P().checked; savePrefs(); for (const m of models) for (const f of [fileOf(m), partOf(m)]) for (let n = 0; ; n++) { try { fs.rmSync(f, { force: true }); break; } catch (e) { if (n > 40) throw new Error('Windows still has the file open. Restart RigWingman and remove it again.'); await new Promise((r) => setTimeout(r, 250)); } }
    tell(); return state();
  }
  const turn = (on) => { if (on) delete P().off; else { P().off = true; sleep(); } savePrefs(); tell(); return state(); };

  // Starts the model. First with the graphics card, and if that fails, with the processor, which always works but is slower.
  function start(m, gpu) {
    return new Promise((ok, no) => {
      const p = fork(), r = { p, wait: new Map(), ready: false, gpu: null }; let done = false; const fail = (e) => { if (!done) { done = true; clearTimeout(late); no(e); } if (run === r) { run = null; tell(); } for (const x of r.wait.values()) x.no(e); r.wait.clear(); }, late = setTimeout(() => { fail(new Error('The brain took too long to start.')); try { p.kill(); } catch { /* gone */ } }, 180000);
      p.on('exit', () => fail(new Error('The brain stopped.')));
      p.on('message', (x) => { if (x.t === 'ready') { done = true; clearTimeout(late); r.ready = true; r.gpu = x.gpu && x.layers ? x.gpu : null; ok(r); } else if (x.t === 'failed') { fail(new Error(x.text)); try { p.kill(); } catch { /* gone */ } } else { const w = r.wait.get(x.id); if (!w) return; if (x.t === 'bit') w.bit(x.bit); else if (x.t === 'mind') w.bit(''); else if (x.t === 'end') { r.wait.delete(x.id); if (x.error) w.no(new Error(x.error)); else w.ok(x.text); } } });
      p.postMessage({ t: 'load', file: fileOf(m), kind: m.kind, gpu, system: B.RULES + (rules ? rules() : '') });
    });
  }
  // The file lies in a folder that other programs can write to, so its fingerprint is checked again the first time it is used after each start.
  let sure = false; const print = async (f) => { const h = crypto.createHash('sha256'); for await (const c of fs.createReadStream(f, { highWaterMark: 1 << 22 })) h.update(c); return h.digest('hex'); };
  let waking = null;
  function wake() {
    if (run && run.ready) return Promise.resolve(run); if (waking) return waking; const m = mine(); if (!m || P().off || playing) return Promise.reject(new Error('The brain is not ready.'));
    waking = (async () => { try { let r = null; if (!sure) { if (await print(fileOf(m)) !== m.sha256) { fs.rmSync(fileOf(m), { force: true }); delete P().checked; savePrefs(); err = 'The brain file was changed by something else, so it was deleted. Please get it again, and scan your PC.'; tell(); throw new Error(err); } sure = true; } if (P().gpu !== 'none') { try { r = await start(m, 'vulkan'); } catch { P().gpu = 'none'; P().gpuAt = Date.now(); savePrefs(); } } if (!r) r = await start(m, null); run = r; tell(); return r; } finally { waking = null; } })(); return waking;
  }
  // A new graphics driver may work where the old one failed, so the card gets another chance after a week.
  if (P().gpu === 'none' && Date.now() - (P().gpuAt || 0) > 7 * 864e5) delete P().gpu;
  // A graphics driver that hangs says nothing at all. After a while the process is ended, and the next question starts a new one.
  async function ask(text, { short = false, bit = () => {}, max, pick, deep, system, cool } = {}) { const r = await wake(), id = ++seq; clearTimeout(idle); let clock = null; const end = () => { if (run === r) sleep(); }, alive = () => { clearTimeout(clock); clock = setTimeout(end, think); }; try { return await new Promise((ok, no) => { alive(); r.wait.set(id, { ok, no, bit: (x) => { alive(); bit(x); } }); r.p.postMessage({ t: 'ask', id, text, short, max, pick, deep, system, cool }); }); } finally { clearTimeout(clock); clearTimeout(idle); idle = setTimeout(sleep, QUIET); if (idle.unref) idle.unref(); } }
  const hush = () => { if (run) run.p.postMessage({ t: 'stop' }); };
  // While a game runs, the graphics card belongs to the game.
  const game = (on) => { playing = !!on; if (playing) { sleep(); if (job && job.step === 'download') { stopGet(); held = true; } } else goOn(); tell(); };
  const ready = () => !!mine() && P().off !== true && !playing;
  return { state, get, stopGet, remove, turn, ask, wake, sleep, hush, game, ready, models };
};
module.exports.MODELS = MODELS;
