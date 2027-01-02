// Mods from Thunderstore for the games in lib/thunder.js: find them, add them with everything they need, switch them on and off, and play without any of them.
// Mods go into the game's own folder. Every file is written down, so taking a mod out leaves nothing behind.
const fs = require('fs'), path = require('path'), T = require('./lib/thunder'), Z = require('./lib/zip');
// The only places a mod may ever write to or be removed from.
const OURS = /^((BepInEx|doorstop_libs|dotnet|unstripped_corlib|corlibs)\/|(winhttp\.dll|doorstop_config\.ini|\.doorstop_version)$)/i;
const DAY = 864e5, EACH = 3e8, ALL = 1.5e9, BOOK = 'rigwingman-mods.json';
module.exports = function makeThunder({ stream, grab, load, save, trash, openPath, games, playing, scanFile, temp, DEMO, demo }) {
  // The list of a big game is kept on the drive. In memory it stays for two minutes after the last search, then it is let go.
  let lists = new Map(), busy = null, letGo = null, unseen = 0; const drop = () => { clearTimeout(letGo); lists = new Map(); require('./lib/tidy').soon(); }, hold = (e) => { clearTimeout(letGo); letGo = setTimeout(drop, 2 * 6e4); if (letGo.unref) letGo.unref(); return e; }; const asked = new Map();
  const game = async (id) => { const g = (await games()).map((x) => ({ ...x, t: T.gameOf(x.name) })).find((x) => x.t && x.t[0] === id && x.dir); if (!g) throw new Error('That game is not on this PC.'); return g; };
  // Only real folders inside the game are touched, never one that is a link to somewhere else.
  const inside = (root, rel) => { if (!Z.safe(rel)) throw new Error('This mod holds a file with a strange name, so nothing was added.'); const p = path.join(root, rel); if (!p.startsWith(root + path.sep)) throw new Error('This mod wants to leave the game\u2019s folder, so nothing was added.'); let at = root; for (const x of rel.split('/').slice(0, -1)) { at = path.join(at, x); let s; try { s = fs.lstatSync(at); } catch { break; } if (s.isSymbolicLink() || !s.isDirectory()) throw new Error('A folder in this game leads somewhere else, so RigWingman stopped.'); } try { if (fs.lstatSync(p).isSymbolicLink()) throw new Error('A file in this game leads somewhere else, so RigWingman stopped.'); } catch (e) { if (e.code !== 'ENOENT') throw e; } return p; };
  const bookAt = (dir) => path.join(dir, 'BepInEx', BOOK), clean = (b) => { const out = {}; for (const [id, m] of Object.entries((b && b.mods) || {})) if (T.FULL.test(id) && m && T.VER.test(m.v) && Array.isArray(m.files)) out[id] = { v: m.v, name: String(m.name || id).slice(0, 90), on: m.on !== false, deps: [].concat(m.deps || []).filter((d) => T.FULL.test(d)).slice(0, 60), asked: !!m.asked, files: m.files.filter((f) => typeof f === 'string' && Z.safe(f) === f && OURS.test(f)).slice(0, 6000) }; return out; };
  const book = (dir) => { try { return clean(JSON.parse(fs.readFileSync(bookAt(dir), 'utf8'))); } catch { return {}; } }, keep = (dir, mods) => { fs.mkdirSync(path.join(dir, 'BepInEx'), { recursive: true }); const t = bookAt(dir) + '.new'; fs.writeFileSync(t, JSON.stringify({ mods })); fs.renameSync(t, bookAt(dir)); };
  // Takes a mod's files out, and the folders that are empty afterwards. Your settings for it stay.
  function sweep(dir, files) {
    const dirs = new Set(); for (const f of files) { if (/^BepInEx\/config\//i.test(f)) continue; for (const p of [f, f + '.off']) { const x = inside(dir, p); if (has(x)) fs.rmSync(x); } for (let d = path.posix.dirname(f); d !== '.' && d !== 'BepInEx'; d = path.posix.dirname(d)) dirs.add(d); }
    for (const d of [...dirs].sort((a, b) => b.length - a.length)) try { fs.rmdirSync(path.join(dir, d)); } catch { /* something else lives there */ }
  }
  const has = (p) => { try { return fs.lstatSync(p).isFile(); } catch { return false; } }, loud = (dir) => has(path.join(dir, 'winhttp.dll')), quietAt = (dir) => path.join(dir, 'winhttp.dll.off');
  const free = (g) => { const n = playing(); if (n && n.name === g.name) throw new Error(`Close ${g.name} first.`); };
  async function list(id, force) {
    const had = lists.get(id); if (had && !force && Date.now() - had.at < DAY) return hold(had); if (!had && !force) { const k = load(`thunder-${id}.json`, null); if (k && Date.now() - k.at < DAY && Array.isArray(k.l)) { const e = { at: k.at, l: k.l }; lists = new Map([[id, e]]); return hold(e); } }
    if (asked.has(id)) return asked.get(id); const p = (async () => { const l = [], r = T.reader((o) => { const m = T.brief(o); if (m) l.push(m); }); await stream(`https://thunderstore.io/c/${id}/api/v1/package/`, (t) => r.push(t)); r.end(); if (!l.length) throw new Error('Thunderstore sent an empty list. Try again later.'); const e = { at: Date.now(), l }; lists = new Map([[id, e]]); save(`thunder-${id}.json`, e); return hold(e); })().finally(() => asked.delete(id)); asked.set(id, p); return p;
  }
  const byId = (l) => new Map(l.map((m) => [m.id, m]));
  async function view(id) {
    if (DEMO) return demo; const g = await game(id), mods = book(g.dir), l = lists.get(id) ? byId(lists.get(id).l) : null, need = (x) => Object.entries(mods).filter(([, m]) => m.deps.includes(x)).map(([, m]) => m.name);
    let other = 0; try { other = fs.readdirSync(path.join(g.dir, 'BepInEx', 'plugins')).filter((n) => !mods[n]).length; } catch { /* no mods folder yet */ }
    return { id, name: g.name, on: loud(g.dir), ready: loud(g.dir) || has(quietAt(g.dir)), other, mods: Object.entries(mods).map(([k, m]) => ({ id: k, name: m.name, v: m.v, on: m.on, asked: m.asked, loader: T.LOADER.test(k), need: need(k), newer: l && l.get(k) && l.get(k).v !== m.v ? l.get(k).v : null })).sort((a, b) => a.loader - b.loader || b.asked - a.asked || a.name.localeCompare(b.name)) };
  }
  async function write(g, m, mods) {
    const buf = await grab(T.link(m), EACH), zip = Z.open(buf), map = T.places(m.id, zip.files.map((f) => f.name)), by = new Map(zip.files.map((f) => [f.name, f])); if (!map.length) throw new Error(`${m.name} holds nothing that RigWingman knows how to add.`);
    // First everything is unpacked and checked in a folder of its own. Only then does the game's folder change.
    const box = fs.mkdtempSync(path.join(temp(), 'rigmod-')); try {
      const file = path.join(box, 'mod.zip'); fs.writeFileSync(file, buf); if (!(await scanFile(file))) unseen++; const todo = []; let n = 0;
      for (const [from, to] of map) { if (!OURS.test(to)) throw new Error('This mod wants to leave its folder, so nothing was added.'); const end = inside(g.dir, to); if (/^BepInEx\/config\//i.test(to) && has(end)) continue; const t = path.join(box, `f${n++}`); fs.writeFileSync(t, zip.read(by.get(from))); todo.push([t, end, to]); }
      const was = mods[m.id] ? mods[m.id].files : [], off = mods[m.id] && !mods[m.id].on, put = []; sweep(g.dir, was);
      for (const [t, end, to] of todo) { fs.mkdirSync(path.dirname(end), { recursive: true }); const o = off && /\.dll$/i.test(end) ? end + '.off' : end; fs.copyFileSync(t, o); put.push(to); } return put;
    } finally { fs.rmSync(box, { recursive: true, force: true }); }
  }
  const api = {
    async games() { if (DEMO) return [{ id: demo.id, name: demo.name, mods: demo.mods.length }]; return (await games()).map((g) => [g, T.gameOf(g.name)]).filter(([g, t]) => t && g.dir).map(([g, t]) => ({ id: t[0], name: g.name, mods: Object.keys(book(g.dir)).length })); },
    view,
    async find(id, q, page) { if (DEMO) return { list: demo.find, total: demo.find.length, page: 0, last: 0 }; await game(id); const e = await list(id), mine = book((await game(id)).dir), r = T.find(e.l, q, page); return { ...r, list: r.list.map((m) => ({ ...m, have: !!mine[m.id], deps: m.deps.length, link: `https://thunderstore.io/c/${id}/p/${m.id.replace('-', '/')}/` })) }; },
    async fresh(id) { if (DEMO) return demo; await game(id); await list(id, true); return view(id); },
    // What would come along? Shown before anything is added.
    async ask(id, mod) { if (DEMO) return { adds: [{ name: 'Sample mod', size: 2e6 }], size: 2e6 }; const g = await game(id), e = await list(id), p = T.plan(byId(e.l), String(mod), book(g.dir)); return { adds: p.map((m) => ({ id: m.id, name: m.name, by: m.by, size: m.size })), size: p.reduce((n, m) => n + m.size, 0) }; },
    async add(id, mod, step = () => {}) {
      if (DEMO) throw new Error('This is a sample PC.'); if (busy) throw new Error('One moment, another mod is being added.'); if (!T.FULL.test(String(mod))) throw new Error('Search for the mod again.');
      busy = id; unseen = 0; try {
        const g = await game(id), e = await list(id), mods = book(g.dir); free(g); const p = T.plan(byId(e.l), String(mod), mods); if (p.reduce((n, m) => n + m.size, 0) > ALL) throw new Error('This pack is bigger than 1.5 GB. Use Thunderstore\u2019s own mod manager for it.'); const added = [];
        for (const m of p) { step({ name: m.name, at: added.length + 1, of: p.length }); const files = await write(g, m, mods); mods[m.id] = { v: m.v, name: m.name, on: mods[m.id] ? mods[m.id].on : true, deps: m.deps, asked: m.id === mod || !!(mods[m.id] && mods[m.id].asked), files }; keep(g.dir, mods); added.push(m.name); }
        if (mods[mod] && !mods[mod].asked) { mods[mod].asked = true; keep(g.dir, mods); } return { added, unseen, view: await view(id) };
      } finally { busy = null; step(null); }
    },
    // A mod that is off keeps its files. Its programs get another ending, so the game does not load them.
    async flip(id, mod, on) { const g = await game(id), mods = book(g.dir), m = mods[String(mod)]; if (!m) throw new Error('That mod is not in this game.'); free(g); if (T.LOADER.test(mod)) throw new Error('This one loads all the others. Use the switch at the top instead.'); for (const f of m.files) { if (!/\.dll$/i.test(f)) continue; const a = inside(g.dir, f), b = a + '.off'; if (on && has(b)) fs.renameSync(b, a); else if (!on && has(a)) fs.renameSync(a, b); } m.on = !!on; keep(g.dir, mods); return view(id); },
    async all(id, on) { const g = await game(id); free(g); const a = path.join(g.dir, 'winhttp.dll'), b = quietAt(g.dir); if (on && !has(a) && has(b)) fs.renameSync(b, a); else if (!on && has(a)) { if (has(b)) fs.rmSync(b); fs.renameSync(a, b); } return view(id); },
    async remove(id, mod) {
      const g = await game(id), mods = book(g.dir), m = mods[String(mod)]; if (!m) throw new Error('That mod is not in this game.'); free(g); const need = Object.entries(mods).filter(([k, x]) => k !== mod && x.deps.includes(mod)).map(([, x]) => x.name); if (need.length) throw new Error(`${need.slice(0, 3).join(', ')} ${need.length > 1 ? 'need' : 'needs'} this one. Take that out first.`);
      sweep(g.dir, m.files); delete mods[mod]; keep(g.dir, mods); return view(id);
    },
    async open(id) { const g = await game(id), p = path.join(g.dir, 'BepInEx'); return openPath(fs.existsSync(p) ? p : g.dir); },
    drop,
  }; return api;
};
