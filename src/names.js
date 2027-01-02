// Finding a friend on the other places you play. You choose which of your names friends see, one by one. RigWingman then opens the friend's page in the
// real app, or copies the name when a company does not allow more. It never presses anything in another program, so nobody's account is at risk.
const PLACES = {
  steam: ['Steam', 'Opens their profile in Steam. Press Add Friend there.'], xbox: ['Xbox', 'Opens their Xbox page. Press Add friend there.'], discord: ['Discord', 'The name is copied. In Discord, press Friends, then Add Friend, and paste it.'], epic: ['Epic Games', 'The name is copied. In the Epic launcher, press the friends icon, then Add Friend, and paste it.'],
  playstation: ['PlayStation', 'The name is copied. On your PlayStation or in the PS App, search for players and paste it.'], nintendo: ['Nintendo', 'The friend code is copied. On your Switch, open your profile, then Add Friend, then Search with Friend Code.'], riot: ['Riot Games', 'The name is copied. In the Riot client, press Add Friend and paste it, with the # part.'],
  battlenet: ['Battle.net', 'The name is copied. In Battle.net, press Add a Friend and paste it, with the # part.'], ea: ['EA', 'The name is copied. In the EA app, open Friends and search for it.'], ubisoft: ['Ubisoft', 'The name is copied. In Ubisoft Connect, open Friends and search for it.'] };
const OPEN = { epic: 'com.epicgames.launcher://', battlenet: 'battlenet://', ubisoft: 'uplay://', discord: 'discord://-/channels/@me' }, clean = (v) => String(v ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>"\\/@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40), MISSING = /does not exist|schema cache|could not find|404|went wrong/i;
module.exports = ({ line, rows, known, open, copy, here = () => [], DEMO }) => {
  const shared = new Map(Object.entries(DEMO ? { steam: 'NightOwl' } : {}));
  async function mine() { const k = known(), id = line.id(); let out = !DEMO && !id, soon = false; if (!DEMO && id) try { shared.clear(); for (const r of await rows('play_names', 'owner, place, name')) if (r.owner === id) shared.set(r.place, r.name); } catch (e) { if (!MISSING.test(e.message)) throw e; soon = true; } return { out, soon, list: Object.entries(PLACES).map(([p, [name]]) => ({ place: p, label: name, name: shared.get(p) || (k[p] && k[p].name) || '', on: shared.has(p), sure: !!(k[p] && k[p].sure) })) }; }
  async function set(place, name, on) {
    if (!Object.hasOwn(PLACES, place)) throw new Error('Unknown place'); if (!on) { if (!DEMO) await line.rpc('name_hide', { p_place: place }); shared.delete(place); return mine(); } const k = known()[place]; name = clean(k && k.sure ? k.name : name); if (name.length < 2) throw new Error('Type your name there first.');
    if (!DEMO) await line.rpc('name_share', { p_place: place, p_name: name, p_ref: place === 'steam' && k && /^7656119\d{10}$/.test(k.ref || '') ? k.ref : null }).catch((e) => { throw new Error(e.message === 'BAD_INPUT' ? 'That name cannot be shared. Names have 2 to 40 letters and no links.' : MISSING.test(e.message) ? 'Sharing names is not switched on yet.' : e.message); }); shared.set(place, name); return mine();
  }
  const isId = (v) => /^[0-9a-f-]{36}$/i.test(String(v)); let seen = new Map();
  async function of(id) { id = String(id); if (!DEMO && !isId(id)) throw new Error('Unknown person'); let l; if (DEMO) l = [{ place: 'steam', name: 'PixelPaladin', ref: '76561198000000002' }, { place: 'epic', name: 'PixelPal' }, { place: 'playstation', name: 'pixel_pal94' }]; else try { l = (await rows('play_names', 'owner, place, name, ref')).filter((r) => r.owner === id); } catch (e) { if (MISSING.test(e.message)) return []; throw e; } l = l.filter((r) => Object.hasOwn(PLACES, r.place) && clean(r.name) === r.name); seen.set(id, l); return l.map((r) => ({ place: r.place, label: PLACES[r.place][0], name: r.name, how: PLACES[r.place][1] })); }
  // Opens only addresses made here, from a name or a number that was checked. The name is always copied too.
  async function add(id, place) {
    const r = (seen.get(String(id)) || []).find((x) => x.place === place); if (!r) throw new Error('Open their profile again first.'); await copy(r.name); if (DEMO) return PLACES[place][1]; let url = null;
    if (place === 'steam') { const page = /^7656119\d{10}$/.test(r.ref || '') ? `https://steamcommunity.com/profiles/${r.ref}` : `https://steamcommunity.com/search/users/#text=${encodeURIComponent(r.name)}`; url = here().includes('steam') ? `steam://openurl/${page}` : page; } else if (place === 'xbox') url = `https://www.xbox.com/play/user/${encodeURIComponent(r.name)}`; else url = place === 'discord' || here().includes(place) ? OPEN[place] || null : null;
    if (url) await open(url).catch(() => {}); return PLACES[place][1];
  }
  return { mine, set, of, add };
};
Object.assign(module.exports, { PLACES, clean });
