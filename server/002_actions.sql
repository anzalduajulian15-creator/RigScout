-- Writing happens only through these functions. Each one checks who is asking and what they may do.
create or replace function app.need() returns uuid language plpgsql stable security definer set search_path = '' as $$ declare m uuid := app.member(); begin if m is null then raise exception 'NOT_ALLOWED' using errcode = 'P0001'; end if; return m; end $$;
create or replace function app.clean(t text) returns text language sql immutable set search_path = '' as $$ select btrim(regexp_replace(coalesce(t, ''), '[\u0001-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]', '', 'g')) $$;

create or replace function public.create_profile(p_handle text, p_name text, p_avatar text, p_of_age boolean) returns void language plpgsql security definer set search_path = '' as $$
declare m uuid := app.me(); n int; begin
  if m is null then raise exception 'NOT_ALLOWED'; end if; if p_of_age is not true then raise exception 'TOO_YOUNG'; end if;
  if lower(p_handle) ~ '(rigscout|admin|moderator|support|official|staff|system)' then raise exception 'HANDLE_TAKEN'; end if;
  select need_level into n from public.avatars where id = p_avatar and need_award is null; if n is null or n > 1 then raise exception 'LOCKED'; end if;
  insert into app.private (user_id) values (m) on conflict do nothing;
  begin insert into public.profiles (id, handle, name, avatar, is_mod) values (m, p_handle, app.clean(p_name), p_avatar, exists (select 1 from app.staff s join auth.users u on lower(u.email) = lower(s.email) where u.id = m));
  exception when unique_violation then raise exception 'HANDLE_TAKEN'; end;
  insert into public.presence (user_id) values (m) on conflict do nothing;
end $$;
create or replace function app.level_of(p_xp int) returns int language sql immutable set search_path = '' as $$ select least(100, 1 + floor(power(greatest(p_xp, 0) / 40.0, 0.62))::int) $$;
create or replace function public.edit_profile(p_name text, p_bio text, p_avatar text, p_colour text, p_showcase text[]) returns void language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); v public.avatars; x int; begin
  perform app.limit_to(m, 'edit', 20, '10 minutes'); select * into v from public.avatars where id = p_avatar; select xp into x from public.profiles where id = m;
  if v.id is null or app.level_of(x) < v.need_level or (v.need_award is not null and not exists (select 1 from public.awards where user_id = m and award = v.need_award)) then raise exception 'LOCKED'; end if;
  if exists (select 1 from unnest(coalesce(p_showcase, '{}')) s where not exists (select 1 from public.awards where user_id = m and award = s)) then raise exception 'LOCKED'; end if;
  update public.profiles set name = app.clean(p_name), bio = app.clean(p_bio), avatar = p_avatar, colour = p_colour, showcase = coalesce(p_showcase, '{}') where id = m;
end $$;
create or replace function public.edit_privacy(p_dm_from text, p_show_awards boolean) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin update app.private set dm_from = p_dm_from, show_awards = p_show_awards where user_id = m; end $$;
create or replace function public.my_private() returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('dm_from', dm_from, 'show_awards', show_awards, 'key_backup', key_backup, 'banned_until', banned_until) from app.private where user_id = app.me() $$;
create or replace function public.set_status(p_status text, p_game text, p_store text) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin
  perform app.limit_to(m, 'status', 40, '5 minutes');
  insert into public.presence (user_id, status, game, store, seen_at) values (m, p_status, nullif(left(app.clean(p_game), 90), ''), nullif(left(app.clean(p_store), 24), ''), now()) on conflict (user_id) do update set status = excluded.status, game = excluded.game, store = excluded.store, seen_at = now(); end $$;

create or replace function public.friend_ask(p_handle text) returns text language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); o uuid; f public.friendships; begin
  perform app.limit_to(m, 'ask', 20, '1 hour'); select id into o from public.profiles where handle operator(extensions.=) p_handle::extensions.citext;
  -- Being blocked looks exactly like the name not existing.
  if o is null or o = m or app.blocked(m, o) then raise exception 'NO_ONE'; end if;
  select * into f from public.friendships where a = least(m, o) and b = greatest(m, o);
  if f.a is not null then if f.state = 'pending' and f.asked_by = o then update public.friendships set state = 'accepted' where a = f.a and b = f.b; return 'accepted'; end if; return f.state; end if;
  if (select count(*) from public.friendships where m in (a, b)) >= 500 then raise exception 'FULL'; end if;
  insert into public.friendships (a, b, asked_by) values (least(m, o), greatest(m, o), m); return 'pending';
end $$;
create or replace function public.friend_accept(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin update public.friendships set state = 'accepted' where a = least(m, p_user) and b = greatest(m, p_user) and state = 'pending' and asked_by = p_user; if not found then raise exception 'NO_ONE'; end if; end $$;
create or replace function public.friend_remove(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin delete from public.friendships where a = least(m, p_user) and b = greatest(m, p_user); end $$;
create or replace function public.block_user(p_user uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin
  if p_on then insert into public.blocks (blocker, blocked) values (m, p_user) on conflict do nothing; delete from public.friendships where a = least(m, p_user) and b = greatest(m, p_user); else delete from public.blocks where blocker = m and blocked = p_user; end if; end $$;

create or replace function public.say(p_channel text, p_body text) returns bigint language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); c public.channels; t text := app.clean(p_body); i bigint; begin
  select * into c from public.channels where id = p_channel; if c.id is null or (c.read_only and not app.mod()) then raise exception 'NOT_ALLOWED'; end if;
  if char_length(t) not between 1 and 500 then raise exception 'LENGTH'; end if;
  perform app.limit_to(m, 'burst', 5, '10 seconds'); perform app.limit_to(m, 'say', 60, '10 minutes');
  -- Links are the usual way scams spread, so public channels take links only to well-known places.
  if exists (select 1 from regexp_matches(t, '(?:https?://|www\.)([^\s/:?#]+)', 'gi') r where lower(regexp_replace(r[1], '^www\.', '')) !~ '^([a-z0-9-]+\.)*(steampowered\.com|steamcommunity\.com|xbox\.com|playstation\.com|nintendo\.com|epicgames\.com|gog\.com|youtube\.com|youtu\.be|twitch\.tv|github\.com)$') then raise exception 'LINK'; end if;
  if exists (select 1 from public.messages where author = m and body = t and created_at > now() - interval '2 minutes') then raise exception 'REPEAT'; end if;
  insert into public.messages (channel, author, body) values (p_channel, m, t) returning id into i; return i;
end $$;
create or replace function public.unsay(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin if app.mod() then update public.messages set hidden = true where id = p_id; else delete from public.messages where id = p_id and author = m; end if; end $$;
create or replace function public.dm_send(p_to uuid, p_uid uuid, p_box text) returns bigint language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); i bigint; begin
  if not app.friends(m, p_to) or app.blocked(m, p_to) or (select dm_from from app.private where user_id = p_to) = 'nobody' then raise exception 'NOT_FRIENDS'; end if;
  perform app.limit_to(m, 'dm', 60, '5 minutes'); insert into public.dms (sender, recipient, uid, box) values (m, p_to, p_uid, p_box) returning id into i; return i;
end $$;
create or replace function public.dm_read(p_from uuid) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin update public.dms set read_at = now() where recipient = m and sender = p_from and read_at is null; end $$;
create or replace function public.dm_clear(p_with uuid) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin delete from public.dms where (sender = m and recipient = p_with) or (sender = p_with and recipient = m); end $$;
create or replace function public.set_dm_key(p_key text, p_backup text) returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.need(); begin perform app.limit_to(m, 'key', 6, '1 day'); update public.profiles set dm_key = p_key, dm_key_at = now() where id = m; update app.private set key_backup = p_backup where user_id = m; end $$;

create or replace function public.report(p_user uuid, p_message bigint, p_reason text, p_quote text) returns void language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); t uuid := p_user; q text := p_quote; begin
  perform app.limit_to(m, 'report', 15, '1 hour'); if p_message is not null then select author, body into t, q from public.messages where id = p_message; end if; if t is null or t = m then raise exception 'NO_ONE'; end if;
  insert into app.reports (reporter, target, message_id, reason, quote) values (m, t, p_message, app.clean(p_reason), left(app.clean(q), 600)) on conflict do nothing;
  -- Three different people reporting the same message hides it until a moderator looks.
  if p_message is not null and (select count(distinct reporter) from app.reports where message_id = p_message) >= 3 then update public.messages set hidden = true where id = p_message; end if;
end $$;
create or replace function public.mod_reports() returns table (id bigint, target uuid, handle text, reason text, quote text, message_id bigint, created_at timestamptz, times bigint) language plpgsql stable security definer set search_path = '' as $$ begin if not app.mod() then raise exception 'NOT_ALLOWED'; end if; return query select r.id, r.target, p.handle::text, r.reason, r.quote, r.message_id, r.created_at, (select count(*) from app.reports x where x.target = r.target) from app.reports r join public.profiles p on p.id = r.target where not r.done order by r.id desc limit 100; end $$;
create or replace function public.mod_act(p_report bigint, p_hours int) returns void language plpgsql security definer set search_path = '' as $$ declare r app.reports; begin if not app.mod() then raise exception 'NOT_ALLOWED'; end if; select * into r from app.reports where id = p_report; if r.id is null then raise exception 'NO_ONE'; end if;
  if p_hours > 0 and not (select is_mod from public.profiles where id = r.target) then update app.private set banned_until = now() + make_interval(hours => least(p_hours, 876000)) where user_id = r.target; update public.messages set hidden = true where id = r.message_id; end if; update app.reports set done = true where target = r.target and (id = p_report or message_id = r.message_id); end $$;

create or replace function public.claim_awards(p_ids text[]) returns int language plpgsql security definer set search_path = '' as $$
declare m uuid := app.need(); n int; begin
  if cardinality(p_ids) > 400 then raise exception 'LENGTH'; end if; perform app.limit_to(m, 'claim', 30, '1 hour');
  insert into public.awards (user_id, award) select m, l.id from public.awards_list l where l.id = any (p_ids) on conflict do nothing; get diagnostics n = row_count;
  if n > 0 then update public.profiles set xp = (select coalesce(sum(l.xp), 0) from public.awards w join public.awards_list l on l.id = w.award where w.user_id = m) where id = m; end if; return n;
end $$;
create or replace function public.award_stats() returns jsonb language sql stable security definer set search_path = '' as $$ select case when app.member() is null then null else jsonb_build_object('players', (select count(*) from public.profiles), 'have', (select coalesce(jsonb_object_agg(award, n), '{}') from (select award, count(*) n from public.awards group by award) x)) end $$;
create or replace function public.top_players() returns table (id uuid, handle text, name text, avatar text, colour text, xp int) language sql stable security definer set search_path = '' as $$ select p.id, p.handle::text, p.name, p.avatar, p.colour, p.xp from public.profiles p where app.member() is not null and app.shows_awards(p.id) and not app.blocked(p.id, app.member()) order by p.xp desc, p.created_at limit 50 $$;
create or replace function public.export_me() returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('profile', (select to_jsonb(p) - 'is_mod' from public.profiles p where p.id = app.me()), 'messages', (select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'body', body, 'at', created_at)), '[]') from public.messages where author = app.me()), 'awards', (select coalesce(jsonb_agg(award), '[]') from public.awards where user_id = app.me()), 'friends', (select coalesce(jsonb_agg(p.handle), '[]') from public.friendships f join public.profiles p on p.id = case when f.a = app.me() then f.b else f.a end where app.me() in (f.a, f.b))) $$;
create or replace function public.delete_me() returns void language plpgsql security definer set search_path = '' as $$ declare m uuid := app.me(); begin if m is null then raise exception 'NOT_ALLOWED'; end if; delete from app.hits where user_id = m; delete from auth.users where id = m; end $$;

do $$ declare f text; begin for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop execute format('revoke execute on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop; end $$;
revoke execute on all functions in schema app from public, anon; revoke execute on function app.limit_to(uuid, text, int, interval), app.need(), app.clean(text), app.level_of(int) from authenticated;

alter publication supabase_realtime add table public.messages, public.dms, public.presence, public.friendships;
create extension if not exists pg_cron;
select cron.schedule('tidy', '17 4 * * *', $$ delete from app.hits where at < now() - interval '2 days'; delete from public.messages where created_at < now() - interval '90 days'; delete from public.dms where created_at < now() - interval '180 days'; update public.presence set status = 'offline', game = null, store = null where seen_at < now() - interval '1 day' and status <> 'offline'; $$);
insert into public.channels (id, name, about, grp, sort, read_only) values
 ('announcements','announcements','News from the RigScout team','RigScout',1,true),('general','general','Talk about anything gaming','RigScout',2,false),('pc-help','pc-help','Stuck? Ask here','RigScout',3,false),('show-your-rig','show-your-rig','Your PC, your parts, your score','RigScout',4,false),
 ('find-players','find-players','Say what you play and when','Play together',10,false),('steam','steam','Steam games and sales','Platforms',20,false),('xbox','xbox','Xbox and Game Pass','Platforms',21,false),('playstation','playstation','PlayStation games','Platforms',22,false),('nintendo','nintendo','Nintendo games','Platforms',23,false),('epic','epic','Epic Games and Fortnite','Platforms',24,false),('riot','riot','VALORANT and League of Legends','Platforms',25,false),('battlenet','battlenet','Blizzard and Call of Duty','Platforms',26,false),('other-games','other-games','GOG, EA, Ubisoft, indie and retro','Platforms',27,false);
