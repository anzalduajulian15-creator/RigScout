// Understands friend lists from Steam's files, Steam's public profile pages and Xbox, and joins them into one list of people.
const { vdf } = require('./library');
const text = (v, n = 60) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
const toId64 = (a) => String(BigInt(a) + 76561197960265728n), toAccount = (id) => String(BigInt(id) - 76561197960265728n);
// Steam keeps the names of friends next to its other settings. Groups sit in the same list and carry a tag.
function steamFriends(file, own) {
  const s = vdf(file), f = s.userlocalconfigstore && s.userlocalconfigstore.friends; if (!f || typeof f !== 'object') return [];
  return Object.entries(f).filter(([id, x]) => /^[1-9]\d{0,9}$/.test(id) && id !== String(own) && +id < 4294967296 && x && typeof x === 'object' && x.name && !('tag' in x)).map(([id, x]) => ({ key: 'steam:' + id, store: 'steam', name: text(x.name) })).slice(0, 400);
}
const tag = (x, n) => { const m = new RegExp(`<${n}>\\s*(?:<!\\[CDATA\\[([\\s\\S]{0,400}?)\\]\\]>|([^<]{0,400}))\\s*</${n}>`).exec(x); return m ? (m[1] ?? m[2]).trim() : null; };
const plainText = (s) => text(String(s || '').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' '), 90);
function steamState(xml) {
  xml = String(xml || '').slice(0, 200000); const id = tag(xml, 'steamID64'); if (!/^7656\d{13}$/.test(id || '')) return null;
  const on = (tag(xml, 'onlineState') || '').toLowerCase(), msg = tag(xml, 'stateMessage') || '', pic = tag(xml, 'avatarMedium') || '', hidden = tag(xml, 'privacyState') !== 'public';
  const game = on === 'in-game' ? plainText(tag(xml, 'gameName') || msg.split(/<br\s*\/?>/i).slice(1).join(' ')).replace(/^In non-Steam game:?\s*/i, '') : '';
  return { id: toAccount(id), name: plainText(tag(xml, 'steamID')), pic: /^https:\/\/[a-z0-9.-]+\.steamstatic\.com\/[\w./-]+$/.test(pic) ? pic : null, state: game || on === 'in-game' ? 'playing' : on === 'online' ? 'online' : hidden && on !== 'offline' ? 'hidden' : 'offline', game: game || null, device: on === 'offline' ? null : 'PC or Steam Deck', seen: on === 'offline' ? plainText(msg).replace(/^Last Online\s*/i, '') || null : null };
}
const DEVICE = [[/scarlett|series/i, 'Xbox Series X|S'], [/xbox ?one|^one$|durango/i, 'Xbox One'], [/360/, 'Xbox 360'], [/win|pc/i, 'PC'], [/ios|iphone|android|mobile/i, 'Phone'], [/playstation|ps[45]/i, 'PlayStation'], [/nintendo|switch/i, 'Switch'], [/cloud/i, 'Cloud gaming']];
const device = (d) => { const hit = DEVICE.find(([re]) => re.test(d || '')); return hit ? hit[1] : text(d, 24) || null; };
function xboxPeople(j) {
  const list = [].concat((j && (j.people || (j.content && j.content.people))) || []);
  return list.filter((p) => p && /^\d{5,20}$/.test(String(p.xuid)) && (p.gamertag || p.displayName)).slice(0, 500).map((p) => {
    const d = [].concat(p.presenceDetails || []).filter(Boolean), get = (o, a, b) => (o ? o[a] ?? o[b] : undefined), main = d.find((x) => get(x, 'IsGame', 'isGame')) || d.find((x) => get(x, 'IsPrimary', 'isPrimary')) || d[0], online = /online/i.test(p.presenceState || ''), game = online && main && get(main, 'IsGame', 'isGame') ? text(String(get(main, 'PresenceText', 'presenceText') || p.presenceText || '').split(/ - /)[0], 90) : null;
    const pic = String(p.displayPicRaw || ''); let ok = null; try { const u = new URL(pic.replace(/^http:/, 'https:')); if (/(^|\.)xboxlive\.com$/.test(u.hostname)) { u.searchParams.set('w', '128'); u.searchParams.set('h', '128'); ok = u.href; } } catch { /* no picture */ }
    return { key: 'xbox:' + p.xuid, store: 'xbox', name: text(p.modernGamertag && p.modernGamertagSuffix ? `${p.modernGamertag}#${p.modernGamertagSuffix}` : p.gamertag || p.displayName), gamertag: text(p.gamertag, 30), pic: ok, state: game ? 'playing' : online ? (/away/i.test(p.presenceState) ? 'away' : 'online') : 'offline', game, device: online ? device(get(main, 'Device', 'device')) : null, seen: null };
  });
}
// What someone pastes to add a Steam friend: a profile link, a long ID, or a custom name.
function steamLink(v) {
  v = String(v || '').trim(); const m = /^(?:https?:\/\/)?(?:www\.)?steamcommunity\.com\/(id|profiles)\/([\w-]{2,64})\/?(?:[?#].*)?$/i.exec(v);
  if (m) return m[1].toLowerCase() === 'profiles' ? (/^7656\d{13}$/.test(m[2]) ? `profiles/${m[2]}` : null) : `id/${m[2]}`;
  return /^7656\d{13}$/.test(v) ? `profiles/${v}` : /^[\w-]{2,64}$/.test(v) ? `id/${v}` : null;
}
const RANK = { playing: 0, online: 1, away: 2, offline: 3, hidden: 4, none: 5 };
// Joins accounts that belong to one person, and shows whichever account is busiest.
function people(accounts, conf = {}) {
  const links = conf.links || {}, fav = new Set(conf.fav || []), hide = new Set(conf.hidden || []), top = (k) => { for (let i = 0; i < 10 && links[k] && links[k] !== k; i++) k = links[k]; return k; }, all = new Map(), have = new Set(accounts.map((x) => x.key));
  for (const x of accounts) { const k = have.has(top(x.key)) ? top(x.key) : x.key; if (!all.has(k)) all.set(k, []); all.get(k).push(x); }
  return [...all].map(([key, list]) => {
    list.sort((a, b) => RANK[a.state] - RANK[b.state]); const lead = list.find((x) => x.key === key) || list[0], best = list[0];
    return { key, name: lead.name, pic: (list.find((x) => x.pic) || {}).pic || null, state: best.state, game: best.game || null, device: best.device || null, on: best.store, seen: best.seen || null, fav: list.some((x) => fav.has(x.key)), hidden: list.some((x) => hide.has(x.key)), accounts: list.map((x) => ({ key: x.key, store: x.store, name: x.name, state: x.state, mine: !!x.mine, gamertag: x.gamertag || null })) };
  }).sort((a, b) => RANK[a.state] - RANK[b.state] || b.fav - a.fav || a.name.localeCompare(b.name));
}
// The same name on two services is often the same person, but not always, so this only asks.
function twins(list, apart = []) { const no = new Set(apart), by = new Map(), out = []; for (const p of list) { if (p.hidden) continue; for (const a of p.accounts) { const n = String(a.gamertag || a.name).toLowerCase().replace(/#\d+$/, '').replace(/[^\p{L}\p{N}]/gu, ''); if (n.length < 4) continue; const q = by.get(n); if (!q) { by.set(n, p); continue; } if (q.key === p.key || q.accounts.some((x) => p.accounts.some((y) => y.store === x.store))) continue; const id = [q.key, p.key].sort().join('|'); if (!no.has(id) && !out.some((t) => t.id === id)) out.push({ id, a: q.key, b: p.key, name: p.name, stores: [q.accounts[0].store, p.accounts[0].store] }); } } return out.slice(0, 5); }
module.exports = { twins, steamFriends, steamState, xboxPeople, steamLink, people, toId64, toAccount };
