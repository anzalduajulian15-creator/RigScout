-- Finding friends the way Steam and Xbox do, and a safer chat. Everything here is checked on the server.
alter table app.private add column friend_code text unique check (friend_code ~ '^[0-9A-HJKMNP-TV-Z]{8}$'),
  add column ask_from text not null default 'everyone' check (ask_from in ('everyone', 'mutual', 'code')),
  add column findable boolean not null default true, add column quiet_until timestamptz;
-- Someone you said no to cannot ask again for 30 days.
create table app.declined (who uuid not null references public.profiles (id) on delete cascade, asker uuid not null references public.profiles (id) on delete cascade, at timestamptz not null default now(), primary key (who, asker));
create index declined_asker_idx on app.declined (asker);
-- Words nobody may use. The list itself is kept off GitHub.
create table app.words (pattern text primary key);
alter table app.declined enable row level security; alter table app.words enable row level security;
create index friendships_a_state_idx on public.friendships (a, state);
create index profiles_name_idx on public.profiles (lower(name) text_pattern_ops);
create index profiles_handle_text_idx on public.profiles (lower(handle::text) text_pattern_ops);

create function app.mutual(x uuid, y uuid) returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::int from (select case when a = x then b else a end o from public.friendships where x in (a, b) and state = 'accepted' intersect select case when a = y then b else a end from public.friendships where y in (a, b) and state = 'accepted') t $$;
-- Who may open a profile: people you can find, people you know, and people who spoke in a channel.
create function app.visible(x uuid, m uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select x = m or (select findable from app.private where user_id = x) or exists (select 1 from public.friendships where a = least(x, m) and b = greatest(x, m)) or exists (select 1 from public.messages where author = x and not hidden) or coalesce((select is_mod from public.profiles where id = m), false) $$;
alter policy r on public.profiles using (id = (select app.me()) or ((select app.member()) is not null and not app.blocked(id, (select app.member())) and app.visible(id, (select app.member()))));
alter policy r on public.awards using (user_id = (select app.member()) or ((select app.member()) is not null and app.shows_awards(user_id) and not app.blocked(user_id, (select app.member())) and app.visible(user_id, (select app.member()))));
alter policy r on public.game_awards using (user_id = (select app.member()) or ((select app.member()) is not null and app.shows_awards(user_id) and not app.blocked(user_id, (select app.member())) and app.visible(user_id, (select app.member()))));

-- One check for everything people write in public: banned words, private details and links.
create function app.check_text(t text, links boolean) returns void language plpgsql stable security definer set search_path to '' as $$
declare plain text := translate(lower(t), '013457@$!_', 'oieastasi '); h text; begin
  if exists (select 1 from app.words w where plain ~ w.pattern or lower(t) ~ w.pattern) then raise exception 'RUDE'; end if;
  if t ~* '[a-z0-9._%+-]+(@|\s*(\(at\)|\[at\])\s*)[a-z0-9-]+(\.|\s*(\(dot\)|\[dot\])\s*)[a-z]{2,}' or t ~ '(^|[^0-9])(\+[0-9][0-9 ().-]{8,16}[0-9]|\(?[0-9]{3}\)?[ .-]+[0-9]{3}[ .-]+[0-9]{4}|[2-9][0-9]{9})($|[^0-9])' then raise exception 'PRIVATE'; end if;
  if t ~* '(\(|\[)\s*dot\s*(\)|\])' then raise exception 'LINK'; end if;
  for h in select lower(r[1]) from regexp_matches(t, '(?:[a-z][a-z0-9+.-]*://|www\.)([^\s/:?#]+)', 'gi') r
    union all select lower(r[1]) from regexp_matches(t, '((?:[a-z0-9-]+\.)+(?:com|net|org|info|biz|xyz|ru|cn|io|gg|tv|ly|click|shop|site|dev|gift|gifts|cc|su|gl|tk|ml|gq|page|club|vip|website|icu|bet|zip|mov|space|tech))(?![a-z0-9-])', 'gi') r
    union all select lower(r[1]) from regexp_matches(t, '((?:[a-z0-9-]+\.)+[a-z]{2,12})/[^\s]', 'gi') r loop
    if links is null then raise exception 'LINK'; elsif not links then raise exception 'NEW_LINK'; end if;
    if regexp_replace(h, '^www\.', '') !~ '^([a-z0-9-]+\.)*(steampowered\.com|steamcommunity\.com|xbox\.com|playstation\.com|nintendo\.com|epicgames\.com|gog\.com|youtube\.com|youtu\.be|twitch\.tv|github\.com)$' then raise exception 'LINK'; end if;
  end loop; end $$;
create function app.not_quiet(m uuid) returns void language plpgsql stable security definer set search_path to '' as $$ begin if exists (select 1 from app.private where user_id = m and quiet_until > now()) then raise exception 'QUIET'; end if; end $$;

create or replace function public.say(p_channel text, p_body text) returns bigint language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); c public.channels; t text := app.clean(p_body); i bigint; begin
  select * into c from public.channels where id = p_channel; if c.id is null or (c.read_only and not app.mod()) then raise exception 'NOT_ALLOWED'; end if;
  perform app.not_quiet(m); if char_length(t) not between 1 and 500 then raise exception 'LENGTH'; end if;
  perform app.limit_to(m, 'burst', 5, '10 seconds'); perform app.limit_to(m, 'say', 60, '10 minutes');
  if t ~* '[0-9A-Z]{4}([- ][0-9A-Z]{4}){5}' then raise exception 'SECRET'; end if;
  perform app.check_text(t, app.mod() or (select created_at < now() - interval '1 day' from public.profiles where id = m));
  if exists (select 1 from regexp_matches(t, ':([a-z]{2,12}):', 'g') r join public.emotes e on e.id = r[1] where not app.open_to(m, e.need_level, e.need_award, e.supporter)) then raise exception 'EMOTE'; end if;
  if exists (select 1 from public.messages where author = m and body = t and created_at > now() - interval '2 minutes') then raise exception 'REPEAT'; end if;
  insert into public.messages (channel, author, body) values (p_channel, m, t) returning id into i; return i;
end $$;

-- Asking to be friends. Every way in goes through here.
create function app.ask(m uuid, o uuid, by_code boolean) returns text language plpgsql security definer set search_path to '' as $$
declare f public.friendships; want text; begin
  perform app.not_quiet(m); if o is null or o = m or app.blocked(m, o) or exists (select 1 from app.private where user_id = o and banned_until > now()) then raise exception 'NO_ONE'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(m, o)::text || greatest(m, o)::text, 1));
  select * into f from public.friendships where a = least(m, o) and b = greatest(m, o);
  if f.a is not null then if f.state = 'pending' and f.asked_by = o then update public.friendships set state = 'accepted' where a = f.a and b = f.b; return 'accepted'; end if; return case when f.state = 'accepted' then 'already' else f.state end; end if;
  if exists (select 1 from app.declined where who = o and asker = m and at > now() - interval '30 days') then raise exception 'NOT_TAKING'; end if;
  select ask_from into want from app.private where user_id = o;
  if not by_code and (want = 'code' or (want = 'mutual' and app.mutual(m, o) = 0)) then raise exception 'NOT_TAKING'; end if;
  if (select count(*) from public.friendships where m in (a, b)) >= 500 or (select count(*) from public.friendships where o in (a, b)) >= 500 then raise exception 'FULL'; end if;
  if (select count(*) from public.friendships where m in (a, b) and asked_by = m and state = 'pending') >= 40 then raise exception 'WAITING'; end if;
  delete from app.declined where who = m and asker = o;
  insert into public.friendships (a, b, asked_by) values (least(m, o), greatest(m, o), m); return 'pending'; end $$;
create or replace function public.friend_ask(p_handle text) returns text language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); begin perform app.limit_to(m, 'ask', 20, '1 hour'); return app.ask(m, (select id from public.profiles where handle operator(extensions.=) p_handle::extensions.citext), false); end $$;
create function public.friend_by_code(p_code text) returns text language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); begin perform app.limit_to(m, 'code', 10, '1 hour'); return app.ask(m, (select user_id from app.private where friend_code = translate(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'OIL', '011')), true); end $$;
create function public.my_code(p_new boolean default false) returns text language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); c text; r bytea; begin
  select friend_code into c from app.private where user_id = m; if c is not null and not p_new then return c; end if; perform app.limit_to(m, 'newcode', 5, '1 day');
  loop r := extensions.gen_random_bytes(8); select string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', (get_byte(r, g) & 31) + 1, 1), '') into c from generate_series(0, 7) g;
    begin update app.private set friend_code = c where user_id = m; return c; exception when unique_violation then null; end; end loop; end $$;
create or replace function public.friend_remove(p_user uuid) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); f public.friendships; begin delete from public.friendships where a = least(m, p_user) and b = greatest(m, p_user) returning * into f;
  if f.asked_by = p_user and f.state = 'pending' then insert into app.declined (who, asker) values (m, p_user) on conflict (who, asker) do update set at = now(); end if; end $$;

create function public.find_players(p_q text) returns table (id uuid, handle text, name text, avatar text, colour text, xp integer, is_mod boolean, supporter_until timestamptz, mutual integer, link text) language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); q text := lower(ltrim(app.clean(p_q), '@')); k text; begin
  if char_length(q) not between 3 and 24 then raise exception 'SHORT'; end if; perform app.limit_to(m, 'find', 60, '10 minutes'); k := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query select t.id, t.handle, t.name, t.avatar, t.colour, t.xp, t.is_mod, t.supporter_until, app.mutual(m, t.id), (select case when f.state = 'accepted' then 'friend' when f.asked_by = m then 'sent' else 'asked' end from public.friendships f where f.a = least(m, t.id) and f.b = greatest(m, t.id))
    from (select p.id, p.handle::text, p.name, p.avatar, p.colour, p.xp, p.is_mod, p.supporter_until from public.profiles p join app.private v on v.user_id = p.id where (lower(p.handle::text) like k or lower(p.name) like k) and p.id <> m and (v.findable or app.friends(m, p.id)) and (v.banned_until is null or v.banned_until < now()) and not app.blocked(p.id, m) order by (lower(p.handle::text) = q) desc, char_length(p.handle::text), p.created_at limit 12) t; end $$;
create function public.friend_ideas() returns table (id uuid, handle text, name text, avatar text, colour text, xp integer, is_mod boolean, supporter_until timestamptz, mutual integer, talked text) language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); begin perform app.limit_to(m, 'ideas', 30, '10 minutes');
  return query with mine as (select case when f.a = m then f.b else f.a end o from public.friendships f where m in (f.a, f.b) and f.state = 'accepted'),
    far as (select case when f.a = mine.o then f.b else f.a end x, count(*)::int n from mine join public.friendships f on mine.o in (f.a, f.b) and f.state = 'accepted' group by 1),
    near as (select g.author x, min(c.name) ch from public.messages g join public.channels c on c.id = g.channel where not g.hidden and not c.read_only and g.created_at > now() - interval '7 days' and g.channel in (select channel from public.messages where author = m and created_at > now() - interval '7 days') group by 1),
    pool as (select coalesce(far.x, near.x) x, coalesce(far.n, 0) n, near.ch from far full join near on near.x = far.x)
    select p.id, p.handle::text, p.name, p.avatar, p.colour, p.xp, p.is_mod, p.supporter_until, pool.n, pool.ch from pool join public.profiles p on p.id = pool.x join app.private v on v.user_id = p.id
    where p.id <> m and v.findable and (v.ask_from = 'everyone' or (v.ask_from = 'mutual' and pool.n > 0)) and (v.banned_until is null or v.banned_until < now()) and not app.blocked(p.id, m) and not exists (select 1 from public.friendships f where f.a = least(m, p.id) and f.b = greatest(m, p.id)) and not exists (select 1 from app.declined d where (d.who = m and d.asker = p.id) or (d.who = p.id and d.asker = m)) order by pool.n desc, p.xp desc limit 12; end $$;
create function public.my_blocks() returns table (id uuid, handle text, name text, avatar text, colour text) language sql stable security definer set search_path to '' as $$ select p.id, p.handle::text, p.name, p.avatar, p.colour from public.blocks b join public.profiles p on p.id = b.blocked where b.blocker = app.member() order by b.created_at desc $$;

-- Three different people with settled accounts reporting someone in a day quiets them until a moderator looks, for a day at most.
create or replace function public.report(p_user uuid, p_message bigint, p_reason text, p_quote text) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); t uuid := p_user; q text := p_quote; begin
  perform app.limit_to(m, 'report', 15, '1 hour'); if p_message is not null then select author, body into t, q from public.messages where id = p_message; end if; if t is null or t = m then raise exception 'NO_ONE'; end if;
  insert into app.reports (reporter, target, message_id, reason, quote) values (m, t, p_message, app.clean(p_reason), left(app.clean(q), 600)) on conflict do nothing;
  if p_message is not null and (select count(distinct reporter) from app.reports where message_id = p_message) >= 3 then update public.messages set hidden = true where id = p_message; end if;
  if (select count(distinct r.reporter) from app.reports r join public.profiles p on p.id = r.reporter where r.target = t and not r.done and r.created_at > now() - interval '1 day' and p.created_at < now() - interval '3 days') >= 3 and not (select is_mod from public.profiles where id = t) then
    update app.private set quiet_until = now() + interval '1 day' where user_id = t and (quiet_until is null or quiet_until < now());
    if found then insert into app.mod_log (target, what, hours, note) values (t, 'quieted by reports', 24, 'Several players reported them in one day'); end if; end if; end $$;
create or replace function public.mod_act(p_report bigint, p_hours integer) returns void language plpgsql security definer set search_path to '' as $$
declare r app.reports; begin if not app.mod() then raise exception 'NOT_ALLOWED'; end if; select * into r from app.reports where id = p_report; if r.id is null then raise exception 'NO_ONE'; end if;
  if p_hours > 0 and not (select is_mod from public.profiles where id = r.target) then update app.private set banned_until = now() + make_interval(hours => least(p_hours, 876000)) where user_id = r.target; update public.messages set hidden = true where id = r.message_id; end if;
  update app.reports set done = true where target = r.target and (id = p_report or message_id = r.message_id);
  if coalesce(p_hours, 0) <= 0 and not exists (select 1 from app.reports where target = r.target and not done) then update app.private set quiet_until = null where user_id = r.target; end if;
  insert into app.mod_log (moderator, target, what, hours, note) values (app.member(), r.target, case when p_hours > 0 then 'paused after a report' else 'closed a report' end, nullif(p_hours, 0), r.reason); end $$;

create function public.set_privacy(p_dm_from text, p_show_awards boolean, p_ask_from text, p_findable boolean) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); begin update app.private set dm_from = p_dm_from, show_awards = p_show_awards, ask_from = p_ask_from, findable = p_findable where user_id = m; end $$;
create or replace function public.my_private() returns jsonb language sql stable security definer set search_path to '' as $$ select jsonb_build_object('dm_from', dm_from, 'show_awards', show_awards, 'key_backup', key_backup, 'banned_until', banned_until, 'ask_from', ask_from, 'findable', findable, 'quiet_until', case when quiet_until > now() then quiet_until end) from app.private where user_id = app.me() $$;
create or replace function public.top_players() returns table (id uuid, handle text, name text, avatar text, colour text, xp integer, supporter_until timestamptz) language sql stable security definer set search_path to '' as $$ select p.id, p.handle::text, p.name, p.avatar, p.colour, p.xp, p.supporter_until from public.profiles p where app.member() is not null and app.shows_awards(p.id) and not app.blocked(p.id, app.member()) and app.visible(p.id, app.member()) order by p.xp desc, p.created_at limit 50 $$;

-- p_safe starts the account with the stricter settings. It does not say why, and nothing about age is stored.
drop function public.create_profile(text, text, text, boolean);
create function public.create_profile(p_handle text, p_name text, p_avatar text, p_of_age boolean, p_safe boolean default false) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.me(); begin
  if m is null then raise exception 'NOT_ALLOWED'; end if; if p_of_age is not true then raise exception 'TOO_YOUNG'; end if;
  if lower(p_handle) ~ '(rigscout|admin|moderator|support|official|staff|system|discord)' then raise exception 'HANDLE_TAKEN'; end if;
  perform app.check_text(app.clean(p_handle), null); perform app.check_text(app.clean(p_name), null);
  if not exists (select 1 from public.avatars where id = p_avatar and need_award is null and need_level = 1 and not supporter) then raise exception 'LOCKED'; end if;
  insert into app.private (user_id, findable, ask_from) values (m, not coalesce(p_safe, false), case when p_safe then 'mutual' else 'everyone' end) on conflict do nothing;
  begin insert into public.profiles (id, handle, name, avatar, is_mod) values (m, p_handle, app.clean(p_name), p_avatar, exists (select 1 from app.staff s join auth.users u on lower(u.email) = lower(s.email) where u.id = m));
  exception when unique_violation then raise exception 'HANDLE_TAKEN'; end;
  insert into public.presence (user_id) values (m) on conflict do nothing; end $$;
create or replace function public.edit_profile(p_name text, p_bio text, p_avatar text, p_colour text, p_showcase text[]) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); v public.avatars; begin
  perform app.limit_to(m, 'edit', 20, '10 minutes'); perform app.not_quiet(m); perform app.check_text(app.clean(p_name), null); perform app.check_text(app.clean(p_bio), true); select * into v from public.avatars where id = p_avatar;
  if v.id is null or not app.open_to(m, v.need_level, v.need_award, v.supporter) then raise exception 'LOCKED'; end if;
  if cardinality(p_showcase) > 6 or exists (select 1 from unnest(coalesce(p_showcase, '{}')) s where s is null or not app.has_award(m, s)) then raise exception 'LOCKED'; end if;
  update public.profiles set name = app.clean(p_name), bio = app.clean(p_bio), avatar = p_avatar, colour = p_colour, showcase = coalesce(p_showcase, '{}') where id = m; end $$;

revoke all on app.declined, app.words from public, anon, authenticated;
revoke execute on function app.mutual(uuid, uuid), app.visible(uuid, uuid), app.check_text(text, boolean), app.not_quiet(uuid), app.ask(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function app.visible(uuid, uuid) to authenticated;
revoke execute on function public.friend_by_code(text), public.my_code(boolean), public.find_players(text), public.friend_ideas(), public.my_blocks(), public.set_privacy(text, boolean, text, boolean), public.create_profile(text, text, text, boolean, boolean) from public, anon;
grant execute on function public.friend_by_code(text), public.my_code(boolean), public.find_players(text), public.friend_ideas(), public.my_blocks(), public.set_privacy(text, boolean, text, boolean), public.create_profile(text, text, text, boolean, boolean) to authenticated;
select cron.schedule('tidy-declined', '53 4 * * *', $$ delete from app.declined where at < now() - interval '30 days' $$);
-- Painted portraits, new in 6.3 (same rows as in 005_seed.sql)
insert into public.avatars (id, name, need_level, need_award, supporter) values ('a107','Neon Duchess',1,null,false),('a108','Night Shift',1,null,false),('a109','Ember Knight',8,null,false),('a110','Static',5,null,false),('a111','Velvet Oracle',1,null,false),('a112','Old Guard',1,null,false),('a113','Gothic Glitch',15,null,false),('a114','Boss Fight',20,null,false),('a115','Quiet Storm',12,null,false),('a116','Lucky Shot',1,'rig.sessions.10',false),('a117','Root Access',3,null,false),('a118','Last Round',25,null,false),('a119','Pole Position',1,null,false),('a120','The Chairman',18,null,false),('a121','Jade Fiend',10,null,false),('a122','Rainwalker',1,'rig.days.14',false),('a123','Half Chrome',22,null,false),('a124','Hedge Witch',6,null,false),('a125','Frostbeard',30,null,false),('a126','Moon Hunter',1,null,false),('a127','Dial Tone',1,null,false),('a128','Crimson Tide',9,null,false),('a129','Iron Vow',14,null,false),('a130','Snow Viper',16,null,false),('a131','Doc Voltage',7,null,false),('a132','Street Saint',4,null,false),('a133','Sandstorm',11,null,false),('a134','Violet Hour',24,null,false),('a135','Deep Diver',17,null,false),('a136','Old Magic',28,null,false),('a137','Final Form',35,null,false) on conflict (id) do update set name = excluded.name, need_level = excluded.need_level, need_award = excluded.need_award, supporter = excluded.supporter;
