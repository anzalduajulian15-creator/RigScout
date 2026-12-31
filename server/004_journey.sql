-- Version 2 of the community: sets for every game, more avatars, emotes, supporters, Discord links,
-- private messages that disappear, and more tools for moderators.
alter table public.avatars drop constraint avatars_id_check; alter table public.avatars add constraint avatars_id_check check (id ~ '^a[0-9]{2,3}$');
alter table public.avatars add column supporter boolean not null default false;
create table public.emotes (id text primary key check (id ~ '^[a-z]{2,12}$'), need_level int not null default 1, need_award text, supporter boolean not null default false);
create table public.game_steps (id text primary key check (id ~ '^[a-z][0-9]{1,4}$'), xp int not null check (xp between 1 and 1000), tier text not null check (tier in ('bronze','silver','gold','platinum')));
create table public.game_awards (user_id uuid not null references public.profiles(id) on delete cascade, game text not null check (char_length(game) <= 52 and game ~ '^(s[1-9][0-9]{0,8}|n-[a-z0-9]+(-[a-z0-9]+)*)$'), step text not null references public.game_steps(id), at timestamptz not null default now(), primary key (user_id, game, step));
create index on public.game_awards (step);
alter table public.profiles add column supporter_until timestamptz;
alter table public.dms add column expires_at timestamptz; create index on public.dms (expires_at) where expires_at is not null;
create table public.links (user_id uuid primary key references public.profiles(id) on delete cascade, discord_id text not null unique check (discord_id ~ '^[0-9]{15,22}$'), discord_name text not null check (char_length(discord_name) between 1 and 40), at timestamptz not null default now());
-- Supporters are matched by a fingerprint of the email they used on Ko-fi. The address itself is never stored here.
create table app.supporters (mail text primary key check (mail ~ '^[0-9a-f]{64}$'), until timestamptz not null);
create table app.payments (id text primary key check (char_length(id) between 8 and 80), at timestamptz not null default now());
create table app.mod_log (id bigint generated always as identity primary key, moderator uuid, target uuid, what text not null, hours int, note text check (char_length(note) <= 300), at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['emotes','game_steps','game_awards','links'] loop execute format('alter table public.%I enable row level security; alter table public.%I force row level security; revoke all on public.%I from anon, authenticated; grant select on public.%I to authenticated', t, t, t, t); end loop;
  foreach t in array array['supporters','payments','mod_log'] loop execute format('alter table app.%I enable row level security; revoke all on app.%I from public, anon, authenticated', t, t); end loop;
end $$;
create policy r on public.emotes for select to authenticated using (true);
create policy r on public.game_steps for select to authenticated using (true);
create policy r on public.game_awards for select to authenticated using (user_id = (select app.member()) or ((select app.member()) is not null and app.shows_awards(user_id) and not app.blocked(user_id, (select app.member()))));
create policy r on public.links for select to authenticated using (user_id = (select app.member()) or (app.friends(user_id, (select app.member())) and not app.blocked(user_id, (select app.member()))));
drop policy r on public.dms; create policy r on public.dms for select to authenticated using ((select app.member()) in (sender, recipient) and (expires_at is null or expires_at > now()));

create or replace function app.level_of(p_xp int) returns int language sql immutable set search_path = '' as $$ select least(500, 1 + floor(power(greatest(p_xp, 0)::float8 / 24, 0.62::float8) + 1e-9)::int) $$;
create or replace function app.add_up(m uuid) returns void language sql security definer set search_path = '' as $$ update public.profiles set xp = (select coalesce(sum(l.xp), 0) from public.awards w join public.awards_list l on l.id = w.award where w.user_id = m) + (select coalesce(sum(s.xp), 0) from public.game_awards g join public.game_steps s on s.id = g.step where g.user_id = m) where id = m $$;
create or replace function app.supports(m uuid) returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((select supporter_until > now() from public.profiles where id = m), false) $$;
create or replace function app.open_to(m uuid, p_level int, p_award text, p_supporter boolean) returns boolean language sql stable security definer set search_path = '' as $$ select case when p_supporter then app.supports(m) else app.level_of((select xp from public.profiles where id = m)) >= p_level and (p_award is null or exists (select 1 from public.awards where user_id = m and award = p_award)) end $$;
create or replace function app.has_award(m uuid, a text) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.awards where user_id = m and award = a) or exists (select 1 from public.game_awards where user_id = m and a = 'g.' || game || '.' || step) $$;

create or replace function public.create_profile(p_handle text, p_name text, p_avatar text, p_of_age boolean) returns void language plpgsql security definer set search_path = '' as $$
declare m uuid := app.me(); begin
  if m is null then raise exception 'NOT_ALLOWED'; end if; if p_of_age is not true then raise exception 'TOO_YOUNG'; end if;
  if lower(p_handle) ~ '(rigscout|admin|moderator|support|official|staff|system|discord)' then raise exception 'HANDLE_TAKEN'; end if;
  if not exists (select 1 from public.avatars where id = p_avatar and need_award is null and need_level = 1 and not supporter) then raise exception 'LOCKED'; end if;
  insert into app.private (user_id) values (m) on conflict do nothing;
  begin insert into public.profiles (id, handle, name, avatar, is_mod) values (m, p_handle, app.clean(p_name), p_avatar, exists (select 1 from app.staff s join auth.users u on lower(u.email) = lower(s.email) where u.id = m));
  exception when unique_violation then raise exception 'HANDLE_TAKEN'; end;
  insert into public.presence (user_id) values (m) on conflict do nothing;
end $$;
create or replace function public.edit_profile(p_name text, p_bio text, p_avatar text, p_colour text, p_showcase text[]) returns void language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); v public.avatars; begin
  perform app.limit_to(m, 'edit', 20, '10 minutes'); select * into v from public.avatars where id = p_avatar;
  if v.id is null or not app.open_to(m, v.need_level, v.need_award, v.supporter) then raise exception 'LOCKED'; end if;
  if cardinality(p_showcase) > 6 or exists (select 1 from unnest(coalesce(p_showcase, '{}')) s where s is null or not app.has_award(m, s)) then raise exception 'LOCKED'; end if;
  update public.profiles set name = app.clean(p_name), bio = app.clean(p_bio), avatar = p_avatar, colour = p_colour, showcase = coalesce(p_showcase, '{}') where id = m;
end $$;

create or replace function public.claim_awards(p_ids text[]) returns int language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); n int; begin
  if cardinality(p_ids) > 400 then raise exception 'LENGTH'; end if; perform app.limit_to(m, 'claim', 30, '1 hour');
  insert into public.awards (user_id, award) select m, l.id from public.awards_list l where l.id = any (p_ids) on conflict do nothing; get diagnostics n = row_count;
  if n > 0 then perform app.add_up(m); end if; return n;
end $$;
-- Takes {"s730": ["h1","p25"], ...}. Anything that is not a real step of a well-formed game is dropped.
create or replace function public.claim_games(p_sets jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); n int; begin
  if jsonb_typeof(p_sets) <> 'object' or pg_column_size(p_sets) > 60000 or (select count(*) from jsonb_object_keys(p_sets)) > 200 then raise exception 'LENGTH'; end if;
  perform app.limit_to(m, 'claimg', 60, '1 hour');
  if (select count(distinct game) from public.game_awards where user_id = m) > 5000 then raise exception 'FULL'; end if;
  insert into public.game_awards (user_id, game, step) select distinct m, k.key, s.id from jsonb_each(p_sets) k cross join lateral jsonb_array_elements_text(case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end) v join public.game_steps s on s.id = v.value
    where char_length(k.key) <= 52 and k.key ~ '^(s[1-9][0-9]{0,8}|n-[a-z0-9]+(-[a-z0-9]+)*)$' on conflict do nothing; get diagnostics n = row_count;
  if n > 0 then perform app.add_up(m); end if; return n;
end $$;

create or replace function public.say(p_channel text, p_body text) returns bigint language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); c public.channels; t text := app.clean(p_body); i bigint; begin
  select * into c from public.channels where id = p_channel; if c.id is null or (c.read_only and not app.mod()) then raise exception 'NOT_ALLOWED'; end if;
  if char_length(t) not between 1 and 500 then raise exception 'LENGTH'; end if;
  perform app.limit_to(m, 'burst', 5, '10 seconds'); perform app.limit_to(m, 'say', 60, '10 minutes');
  -- A recovery code should never be posted, whoever asked for it.
  if t ~* '[0-9A-Z]{4}([- ][0-9A-Z]{4}){5}' then raise exception 'SECRET'; end if;
  -- Links are the usual way scams spread, so public channels take links only to well-known places.
  if exists (select 1 from regexp_matches(t, '(?:https?://|www\.)([^\s/:?#]+)', 'gi') r where lower(regexp_replace(r[1], '^www\.', '')) !~ '^([a-z0-9-]+\.)*(steampowered\.com|steamcommunity\.com|xbox\.com|playstation\.com|nintendo\.com|epicgames\.com|gog\.com|youtube\.com|youtu\.be|twitch\.tv|github\.com)$') then raise exception 'LINK'; end if;
  if exists (select 1 from regexp_matches(t, ':([a-z]{2,12}):', 'g') r join public.emotes e on e.id = r[1] where not app.open_to(m, e.need_level, e.need_award, e.supporter)) then raise exception 'EMOTE'; end if;
  if exists (select 1 from public.messages where author = m and body = t and created_at > now() - interval '2 minutes') then raise exception 'REPEAT'; end if;
  insert into public.messages (channel, author, body) values (p_channel, m, t) returning id into i; return i;
end $$;
drop function public.dm_send(uuid, uuid, text);
create function public.dm_send(p_to uuid, p_uid uuid, p_box text, p_minutes int default null) returns bigint language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); i bigint; begin
  if not app.friends(m, p_to) or app.blocked(m, p_to) or (select dm_from from app.private where user_id = p_to) = 'nobody' then raise exception 'NOT_FRIENDS'; end if;
  if p_minutes is not null and p_minutes not in (60, 1440, 10080) then raise exception 'LENGTH'; end if;
  perform app.limit_to(m, 'dm', 60, '5 minutes'); insert into public.dms (sender, recipient, uid, box, expires_at) values (m, p_to, p_uid, p_box, now() + make_interval(mins => p_minutes)) returning id into i; return i;
end $$;

-- Supporters and Discord. The first two can only be called by RigScout's own server code, never by a person.
create function public.kofi_paid(p_mail text, p_days int, p_txn text) returns boolean language plpgsql security definer set search_path = '' as $$ begin
  if p_days not between 1 and 400 then raise exception 'LENGTH'; end if; insert into app.payments (id) values (p_txn) on conflict do nothing; if not found then return false; end if;
  insert into app.supporters as s (mail, until) values (p_mail, now() + make_interval(days => p_days)) on conflict (mail) do update set until = least(greatest(s.until, now()) + make_interval(days => p_days), now() + interval '3 years'); return true; end $$;
create function public.link_discord(p_user uuid, p_id text, p_name text) returns void language plpgsql security definer set search_path = '' as $$ begin
  if exists (select 1 from public.links where discord_id = p_id and user_id <> p_user) then raise exception 'DISCORD_TAKEN'; end if;
  insert into public.links (user_id, discord_id, discord_name) values (p_user, p_id, left(app.clean(p_name), 40)) on conflict (user_id) do update set discord_id = excluded.discord_id, discord_name = excluded.discord_name, at = now(); end $$;
create function public.unlink_discord() returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin delete from public.links where user_id = m; end $$;
create function public.who_am_i() returns uuid language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin perform app.limit_to(m, 'whoami', 10, '10 minutes'); return m; end $$;
create function public.check_supporter() returns timestamptz language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); u timestamptz; begin
  select s.until into u from app.supporters s join auth.users a on s.mail = encode(sha256(convert_to(lower(a.email), 'UTF8')), 'hex') where a.id = m; update public.profiles set supporter_until = u where id = m and supporter_until is distinct from u; return u; end $$;

-- Moderators
create or replace function public.mod_act(p_report bigint, p_hours int) returns void language plpgsql security definer set search_path = '' as $$ declare r app.reports; begin if not app.mod() then raise exception 'NOT_ALLOWED'; end if; select * into r from app.reports where id = p_report; if r.id is null then raise exception 'NO_ONE'; end if;
  if p_hours > 0 and not (select is_mod from public.profiles where id = r.target) then update app.private set banned_until = now() + make_interval(hours => least(p_hours, 876000)) where user_id = r.target; update public.messages set hidden = true where id = r.message_id; end if; update app.reports set done = true where target = r.target and (id = p_report or message_id = r.message_id);
  insert into app.mod_log (moderator, target, what, hours, note) values (app.member(), r.target, case when p_hours > 0 then 'paused after a report' else 'closed a report' end, nullif(p_hours, 0), r.reason); end $$;
create function public.mod_pause(p_user uuid, p_hours int, p_note text) returns void language plpgsql security definer set search_path = '' as $$ begin
  if not app.mod() or coalesce((select is_mod from public.profiles where id = p_user), true) then raise exception 'NOT_ALLOWED'; end if;
  update app.private set banned_until = case when p_hours > 0 then now() + make_interval(hours => least(p_hours, 876000)) end where user_id = p_user;
  if p_hours >= 168 then update public.messages set hidden = true where author = p_user and created_at > now() - interval '7 days'; end if;
  insert into app.mod_log (moderator, target, what, hours, note) values (app.member(), p_user, case when p_hours > 0 then 'paused' else 'let back in' end, nullif(p_hours, 0), left(app.clean(p_note), 300)); end $$;
create function public.mod_history() returns table (at timestamptz, moderator text, target uuid, handle text, what text, hours int, note text) language plpgsql stable security definer set search_path = '' as $$ begin if not app.mod() then raise exception 'NOT_ALLOWED'; end if; return query select l.at, a.handle::text, l.target, t.handle::text, l.what, l.hours, l.note from app.mod_log l left join public.profiles a on a.id = l.moderator left join public.profiles t on t.id = l.target order by l.id desc limit 100; end $$;

drop function public.top_players(); create function public.top_players() returns table (id uuid, handle text, name text, avatar text, colour text, xp int, supporter_until timestamptz) language sql stable security definer set search_path = '' as $$ select p.id, p.handle::text, p.name, p.avatar, p.colour, p.xp, p.supporter_until from public.profiles p where app.member() is not null and app.shows_awards(p.id) and not app.blocked(p.id, app.member()) order by p.xp desc, p.created_at limit 50 $$;
create or replace function public.export_me() returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('profile', (select to_jsonb(p) - 'is_mod' from public.profiles p where p.id = app.me()), 'messages', (select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'body', body, 'at', created_at)), '[]') from public.messages where author = app.me()), 'awards', (select coalesce(jsonb_agg(award), '[]') from public.awards where user_id = app.me()), 'game_awards', (select coalesce(jsonb_agg(game || '.' || step), '[]') from public.game_awards where user_id = app.me()), 'discord', (select to_jsonb(l) - 'user_id' from public.links l where l.user_id = app.me()), 'friends', (select coalesce(jsonb_agg(p.handle), '[]') from public.friendships f join public.profiles p on p.id = case when f.a = app.me() then f.b else f.a end where app.me() in (f.a, f.b))) $$;

do $$ declare f text; begin for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop execute format('revoke execute on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop; end $$;
revoke execute on function public.kofi_paid(text, int, text), public.link_discord(uuid, text, text) from authenticated; grant execute on function public.kofi_paid(text, int, text), public.link_discord(uuid, text, text) to service_role;
revoke execute on function app.level_of(int), app.add_up(uuid), app.supports(uuid), app.open_to(uuid, int, text, boolean), app.has_award(uuid, text) from public, anon, authenticated;
select cron.schedule('vanish', '*/5 * * * *', $$ delete from public.dms where expires_at < now() $$);
select cron.schedule('tidy-pay', '41 4 * * *', $$ delete from app.payments where at < now() - interval '400 days'; delete from app.supporters where until < now() - interval '90 days'; delete from app.mod_log where at < now() - interval '2 years' $$);
