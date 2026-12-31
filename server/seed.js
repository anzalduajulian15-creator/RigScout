// Writes 005_seed.sql from the app's own lists, so the app and the server always agree. Run: node server/seed.js
const fs = require('fs'), path = require('path'), W = require('../src/data/awards'), G = require('../src/lib/gameset'), q = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const rows = (l, f) => l.map((x) => `(${f(x)})`).join(',');
fs.writeFileSync(path.join(__dirname, '005_seed.sql'), `-- Made by server/seed.js. Do not edit by hand.
insert into public.awards_list (id, xp, tier) values ${rows(W.list, (a) => `${q(a.id)},${a.xp},${q(a.tier)}`)} on conflict (id) do update set xp = excluded.xp, tier = excluded.tier;
delete from public.awards_list where id <> all (array[${W.list.map((a) => q(a.id)).join(',')}]);
insert into public.game_steps (id, xp, tier) values ${rows(G.STEPS, (s) => `${q(s.id)},${s.xp},${q(s.tier)}`)} on conflict (id) do update set xp = excluded.xp, tier = excluded.tier;
insert into public.avatars (id, name, need_level, need_award, supporter) values ${rows(W.AVATARS, (a) => `${q(a.id)},${q(a.name)},${a.level},${q(a.award)},${a.supporter}`)} on conflict (id) do update set name = excluded.name, need_level = excluded.need_level, need_award = excluded.need_award, supporter = excluded.supporter;
insert into public.emotes (id, need_level, need_award, supporter) values ${rows(W.EMOTES, (a) => `${q(a.id)},${a.level},${q(a.award)},${a.supporter}`)} on conflict (id) do update set need_level = excluded.need_level, need_award = excluded.need_award, supporter = excluded.supporter;
`);
