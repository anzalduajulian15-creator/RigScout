// Keeps the friends list: reads it, checks who is online while someone is looking, and remembers your changes to it.
const crypto = require('crypto'), { shell } = require('electron'), F = require('./lib/friends');
module.exports = function makeFriends({ prefs, savePrefs, send, get, base, xboxFriends, DEMO, load, save }) {
  const conf = () => (prefs.friends ||= { fav: [], hidden: [], links: {}, mine: [] }), clean = (v, n) => String(v || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
  const status = DEMO ? {} : load('friends.json', {}); let xbox = [], watching = false, busy = false, at = 0, note = null, xnote = null, done = 0, total = 0;
  const steam = () => { const mine = conf().mine.filter((x) => x.steam).map((x) => ({ key: 'steam:' + x.steam, store: 'steam', name: x.name, mine: true })), own = base().steam, have = new Set(own.map((x) => x.key)); return [...own, ...mine.filter((x) => !have.has(x.key))]; };
  const view = () => { const v = look(); return { ...v, twins: F.twins(v.people, conf().apart) }; };
  function look() {
    if (DEMO) return { people: F.people(require('./lib/demo').friends, conf()), at: Date.now(), busy: false, steam: true, xbox: true };
    const list = [...steam().map((x) => ({ state: 'offline', ...x, ...(status[x.key] || {}), key: x.key, name: (status[x.key] && status[x.key].name) || x.name })), ...xbox, ...conf().mine.filter((x) => !x.steam).map((x) => ({ key: 'mine:' + x.id, store: x.store, name: x.name, state: 'none', mine: true }))];
    return { people: F.people(list, conf()), at, busy, done, total, note, xnote, steam: base().steamReady, xbox: base().xboxReady };
  }
  const push = () => send('friends', view());
  async function check() {
    if (busy || DEMO) return; busy = true; note = null; done = 0;
    const jobs = [(async () => { try { const p = await xboxFriends(); if (p) xbox = F.xboxPeople(p); xnote = null; } catch (e) { xnote = e.message; } push(); })()];
    // People you starred and people who were just online go first. Three at a time keeps Steam happy.
    const fav = new Set(conf().fav), hide = new Set(conf().hidden), queue = steam().filter((x) => !hide.has(x.key)).sort((a, b) => (fav.has(b.key) - fav.has(a.key)) || ((status[b.key] || {}).last || 0) - ((status[a.key] || {}).last || 0)).slice(0, 200); total = queue.length; let bad = 0; push();
    const lane = async () => { while (queue.length && watching && bad < 4) { const x = queue.shift(); try { const s = F.steamState(await get(`https://steamcommunity.com/profiles/${F.toId64(x.key.slice(6))}/?xml=1`, 'text')); if (s) { const was = status[x.key] || {}; status[x.key] = { name: s.name || x.name, pic: s.pic, state: s.state, game: s.game, device: s.device, seen: s.seen, last: ['playing', 'online'].includes(s.state) ? Date.now() : was.last || 0 }; } bad = 0; } catch { bad++; } done++; if (done % 6 === 0) push(); await new Promise((r) => setTimeout(r, 350)); } };
    jobs.push(lane(), lane(), lane()); await Promise.all(jobs); if (bad >= 4) note = 'Steam asked RigWingman to slow down, so some friends may be out of date. It will try again in a few minutes.';
    // Only names and last-seen times are kept between runs, never what anyone was playing.
    if (watching || done) save('friends.json', Object.fromEntries(Object.entries(status).map(([k, v]) => [k, { name: v.name, pic: v.pic, state: 'offline', last: v.last }])));
    busy = false; at = Date.now(); push();
  }
  setInterval(() => { if (watching && Date.now() - at > 3 * 6e4) check(); }, 15000);
  const known = (k) => view().people.some((p) => p.accounts.some((x) => x.key === k)), toggle = (list, k) => { if (!known(k)) throw new Error('That friend is no longer in your list.'); const c = conf(); c[list] = c[list].includes(k) ? c[list].filter((x) => x !== k) : [...c[list], k].slice(-500); savePrefs(); return view(); };
  return {
    get: view, watch(yes) { watching = !!yes; if (yes && Date.now() - at > 6e4) check(); }, check() { at = 0; watching = true; check(); return view(); },
    star: (k) => toggle('fav', String(k)), hide: (k) => toggle('hidden', String(k)),
    apart(id) { id = String(id); if (!F.twins(view().people, conf().apart).some((t) => t.id === id)) return view(); conf().apart = [...(conf().apart || []), id].slice(-200); savePrefs(); return view(); },
    join(a, b) { a = String(a); b = String(b); if (a === b || !known(a) || !known(b)) throw new Error('Pick two different friends.'); const c = conf(); for (const [k, v] of Object.entries(c.links)) if (v === a) c.links[k] = b; delete c.links[b]; c.links[a] = b; savePrefs(); return view(); },
    split(k) { const c = conf(), p = view().people.find((x) => x.key === String(k)); if (p) for (const x of p.accounts) delete c.links[x.key]; savePrefs(); return view(); },
    async add({ store, name }) {
      store = clean(store, 24); name = clean(name, 200); if (!store || !name) throw new Error('Fill in the platform and their name.'); const c = conf(); if (c.mine.length > 199) throw new Error('That is the most friends you can add by hand.');
      if (store === 'Steam' && !DEMO) {
        const at2 = F.steamLink(name); if (!at2) throw new Error('Paste their Steam profile link. In Steam, open their profile, right-click, and choose Copy Page URL.');
        const s = F.steamState(await get(`https://steamcommunity.com/${at2}/?xml=1`, 'text').catch(() => '')); if (!s) throw new Error('Steam has no profile at that link.');
        if (!c.mine.some((x) => x.steam === s.id)) c.mine.push({ id: s.id, steam: s.id, store: 'steam', name: s.name }); status['steam:' + s.id] = { name: s.name, pic: s.pic, state: s.state, game: s.game, device: s.device, seen: s.seen, last: 0 };
      } else c.mine.push({ id: crypto.randomBytes(5).toString('hex'), store, name: name.slice(0, 40) });
      savePrefs(); return view();
    },
    remove(k) { const c = conf(); k = String(k); c.mine = c.mine.filter((x) => 'mine:' + x.id !== k && 'steam:' + x.steam !== k); delete c.links[k]; savePrefs(); return view(); },
    message(k) { const m = /^steam:([1-9]\d{0,9})$/.exec(String(k)); if (!m || !known(String(k))) throw new Error('RigWingman can only open chats for Steam friends.'); return DEMO ? true : shell.openExternal('steam://friends/message/' + F.toId64(m[1])); },
  };
};
