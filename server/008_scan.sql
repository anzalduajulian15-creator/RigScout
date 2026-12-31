-- The automatic check. It reads what people write in public (channels, video titles, names and bios) and passes anything worrying to a moderator.
-- Private messages are locked on people's own PCs, so nothing here can read them.
-- "holds" hides the post until a moderator looks. It never pauses or bans anyone: a person decides that.
create table app.scan_rules (id text primary key, label text not null check (char_length(label) between 3 and 80), holds boolean not null default false, rank int not null default 5, pattern text not null);
-- What may endanger a child is kept as proof for the CyberTipline even if the account is deleted, for one year. "Nothing wrong" erases it.
create table app.kept (id bigint generated always as identity primary key, report bigint, who uuid, handle text, place text, body text, at timestamptz not null default now());
alter table app.scan_rules enable row level security; alter table app.kept enable row level security; revoke all on app.scan_rules, app.kept from public, anon, authenticated;
alter table app.reports add column rule text, add column held boolean not null default false;
create index reports_message_idx on app.reports (message_id) where message_id is not null;

-- The rules themselves are only on the server, so nobody can read them here and write around them.

-- The rule that fits, most serious first. Both the words as typed and a copy with common letter swaps undone are read.
create function app.scan_text(t text) returns app.scan_rules language sql stable security definer set search_path to '' as $$
  with w as (select regexp_replace(replace(lower(t), U&'\2019', ''''), '\s+', ' ', 'g') a) , x as (select a, translate(a, '013457@$!', 'oieastasi') b from w)
  select r from app.scan_rules r, x where x.a ~ r.pattern or x.b ~ r.pattern order by r.rank, r.id limit 1 $$;

create function app.scan_row() returns trigger language plpgsql security definer set search_path to '' as $$
declare r app.scan_rules; who uuid; body text; place text; rep bigint; msg bigint; vid bigint; h text; begin
  if tg_table_name = 'messages' then who := new.author; body := new.body; place := 'channel ' || new.channel; msg := new.id;
  elsif tg_table_name = 'videos' then who := new.author; body := new.title; place := 'video in ' || new.hub; vid := new.id;
  else who := new.id; body := new.name || E'\n' || coalesce(new.bio, ''); place := 'profile';
    if tg_op = 'UPDATE' and new.name = old.name and new.bio is not distinct from old.bio then return null; end if; end if;
  r := app.scan_text(body); if r.id is null then return null; end if;
  -- The same worry about the same profile is one report, not one per save.
  if place = 'profile' and exists (select 1 from app.reports where target = who and rule = r.id and not done and message_id is null and video_id is null) then return null; end if;
  insert into app.reports (reporter, target, message_id, video_id, reason, quote, rule, held) values (null, who, msg, vid, left('Automatic check, ' || r.label || case when r.holds and place <> 'profile' then '. Hidden until you decide' else '' end || ' (' || place || ')', 300), left(case when vid is not null then 'Video: ' || body else body end, 600), r.id, r.holds and place <> 'profile') returning id into rep;
  if r.holds and msg is not null then update public.messages set hidden = true where id = msg; elsif r.holds and vid is not null then update public.videos set hidden = true where id = vid; end if;
  if r.id in ('child', 'groom') then select handle::text into h from public.profiles where id = who; insert into app.kept (report, who, handle, place, body) values (rep, who, h, place, body); end if;
  return null; exception when others then raise warning 'scan failed: %', sqlerrm; return null; end $$;
create trigger scan after insert on public.messages for each row execute function app.scan_row();
create trigger scan after insert on public.videos for each row execute function app.scan_row();
create trigger scan after insert or update of name, bio on public.profiles for each row execute function app.scan_row();

-- "Nothing wrong" puts a post back, but only if the automatic check was the one that hid it.
create function app.scan_clear() returns trigger language plpgsql security definer set search_path to '' as $$ begin
  if new.done and not old.done and new.rule is not null and not exists (select 1 from app.private where user_id = new.target and banned_until > now()) then
    if new.held and new.message_id is not null then update public.messages set hidden = false where id = new.message_id; elsif new.held and new.video_id is not null then update public.videos set hidden = false where id = new.video_id; end if;
    delete from app.kept where report = new.id; end if; return null; end $$;
create trigger scan_clear after update of done on app.reports for each row execute function app.scan_clear();

-- A post a moderator removed themselves stays removed.
create or replace function public.unsay(p_id bigint) returns void language plpgsql security definer set search_path to '' as $$ declare m uuid := app.need(); begin if app.mod() then update public.messages set hidden = true where id = p_id; update app.reports set held = false where message_id = p_id; else delete from public.messages where id = p_id and author = m; end if; end $$;

-- The most serious reports come first.
create or replace function public.mod_reports() returns table (id bigint, target uuid, handle text, reason text, quote text, message_id bigint, created_at timestamptz, times bigint) language plpgsql stable security definer set search_path to '' as $$ begin
  if not app.mod() then raise exception 'NOT_ALLOWED'; end if; return query select r.id, r.target, p.handle::text, r.reason, r.quote, r.message_id, r.created_at, (select count(*) from app.reports x where x.target = r.target) from app.reports r join public.profiles p on p.id = r.target left join app.scan_rules s on s.id = r.rule where not r.done order by (coalesce(s.rank, 3) = 1) desc, r.id desc limit 100; end $$;
revoke execute on function app.scan_text(text), app.scan_row(), app.scan_clear() from public, anon, authenticated;
select cron.schedule('tidy-kept', '23 5 * * *', $$ delete from app.kept where at < now() - interval '1 year' $$);
