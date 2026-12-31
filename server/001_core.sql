-- RigScout community server. Every table is locked by default. The app can only do what a rule below allows.
create extension if not exists citext with schema extensions;
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;
grant usage on schema app to authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema app revoke execute on functions from public;

create table public.avatars (id text primary key check (id ~ '^a[0-9]{2}$'), name text not null, need_level int not null default 1, need_award text);
create table public.awards_list (id text primary key check (id ~ '^[a-z0-9_.-]{2,60}$'), xp int not null check (xp between 1 and 2000), tier text not null check (tier in ('bronze','silver','gold','platinum')));

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle extensions.citext not null unique check (handle::text ~ '^[A-Za-z0-9_]{3,20}$'),
  name text not null check (char_length(name) between 1 and 24),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar text not null default 'a01' references public.avatars(id),
  colour text not null default 'gpu' check (colour in ('gpu','cpu','ram','disk','board','cool','sun','good')),
  xp int not null default 0, showcase text[] not null default '{}' check (cardinality(showcase) <= 6),
  dm_key text check (dm_key is null or dm_key ~ '^[A-Za-z0-9+/]{43}=$'), dm_key_at timestamptz,
  is_mod boolean not null default false, created_at timestamptz not null default now()
);
create table app.private (user_id uuid primary key references auth.users(id) on delete cascade, banned_until timestamptz, terms_at timestamptz not null default now(), key_backup text check (char_length(key_backup) <= 600), dm_from text not null default 'friends' check (dm_from in ('friends','nobody')), show_awards boolean not null default true);
create table app.staff (email text primary key);
create table app.hits (user_id uuid not null, kind text not null, at timestamptz not null default now());
create index on app.hits (user_id, kind, at);

create table public.friendships (a uuid not null references public.profiles(id) on delete cascade, b uuid not null references public.profiles(id) on delete cascade, asked_by uuid not null, state text not null default 'pending' check (state in ('pending','accepted')), created_at timestamptz not null default now(), primary key (a, b), check (a < b), check (asked_by in (a, b)));
create index on public.friendships (b);
create table public.blocks (blocker uuid not null references public.profiles(id) on delete cascade, blocked uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now(), primary key (blocker, blocked), check (blocker <> blocked));
create index on public.blocks (blocked);
create table public.presence (user_id uuid primary key references public.profiles(id) on delete cascade, status text not null default 'offline' check (status in ('online','away','dnd','offline')), game text check (char_length(game) <= 90), store text check (char_length(store) <= 24), seen_at timestamptz not null default now());
create table public.channels (id text primary key check (id ~ '^[a-z0-9-]{2,30}$'), name text not null, about text not null default '', grp text not null default 'RigScout', sort int not null default 0, read_only boolean not null default false);
create table public.messages (id bigint generated always as identity primary key, channel text not null references public.channels(id), author uuid not null references public.profiles(id) on delete cascade, body text not null check (char_length(body) between 1 and 500), created_at timestamptz not null default now(), hidden boolean not null default false);
create index on public.messages (channel, id desc);
create index on public.messages (author);
-- Private messages arrive already locked. The server stores them but has no key that opens them.
create table public.dms (id bigint generated always as identity primary key, sender uuid not null references public.profiles(id) on delete cascade, recipient uuid not null references public.profiles(id) on delete cascade, uid uuid not null unique, box text not null check (char_length(box) between 40 and 4000 and box ~ '^[A-Za-z0-9+/=.]+$'), created_at timestamptz not null default now(), read_at timestamptz, check (sender <> recipient));
create index on public.dms (recipient, id desc);
create index on public.dms (sender, id desc);
create table public.awards (user_id uuid not null references public.profiles(id) on delete cascade, award text not null references public.awards_list(id), at timestamptz not null default now(), primary key (user_id, award));
create index on public.awards (award);
create table app.reports (id bigint generated always as identity primary key, reporter uuid references public.profiles(id) on delete set null, target uuid references public.profiles(id) on delete cascade, message_id bigint, reason text not null check (char_length(reason) between 3 and 300), quote text check (char_length(quote) <= 600), created_at timestamptz not null default now(), done boolean not null default false);
create unique index on app.reports (reporter, message_id) where message_id is not null;

do $$ declare t text; begin
  foreach t in array array['avatars','awards_list','profiles','friendships','blocks','presence','channels','messages','dms','awards'] loop execute format('alter table public.%I enable row level security; alter table public.%I force row level security; revoke all on public.%I from anon, authenticated', t, t, t); end loop;
  foreach t in array array['private','staff','hits','reports'] loop execute format('alter table app.%I enable row level security; revoke all on app.%I from public, anon, authenticated', t, t); end loop;
end $$;

-- Who is asking. Only sign-ins made with a code from the person's own inbox count. This stops anyone who registers
-- someone else's address with a password from getting in later.
create or replace function app.me() returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null and coalesce(u.is_anonymous, false) = false
    and exists (select 1 from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) m where m ->> 'method' in ('otp', 'magiclink', 'email/signup'))
$$;
create or replace function app.member() returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p join app.private v on v.user_id = p.id where p.id = app.me() and (v.banned_until is null or v.banned_until < now())
$$;
create or replace function app.blocked(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x)) $$;
create or replace function app.friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.friendships where a = least(x, y) and b = greatest(x, y) and state = 'accepted') $$;
create or replace function app.mod() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((select is_mod from public.profiles where id = app.member()), false) $$;
create or replace function app.shows_awards(x uuid) returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((select show_awards from app.private where user_id = x), false) $$;
grant execute on function app.me(), app.member(), app.blocked(uuid, uuid), app.friends(uuid, uuid), app.mod(), app.shows_awards(uuid) to authenticated;
-- Counts what one person does and stops them past a limit.
create or replace function app.limit_to(who uuid, what text, most int, span interval) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(who::text || what, 0));
  if (select count(*) from app.hits where user_id = who and kind = what and at > now() - span) >= most then raise exception 'SLOW_DOWN' using errcode = 'P0001'; end if;
  insert into app.hits (user_id, kind) values (who, what);
end $$;

-- Reading
grant select on public.avatars, public.awards_list, public.channels, public.profiles, public.friendships, public.blocks, public.presence, public.messages, public.dms, public.awards to authenticated;
create policy r on public.avatars for select to authenticated using (true);
create policy r on public.awards_list for select to authenticated using (true);
create policy r on public.channels for select to authenticated using ((select app.member()) is not null);
create policy r on public.profiles for select to authenticated using (id = (select app.me()) or ((select app.member()) is not null and not app.blocked(id, (select app.member()))));
create policy r on public.friendships for select to authenticated using ((select app.member()) in (a, b));
create policy r on public.blocks for select to authenticated using (blocker = (select app.member()));
create policy r on public.presence for select to authenticated using (user_id = (select app.member()) or (app.friends(user_id, (select app.member())) and not app.blocked(user_id, (select app.member()))));
create policy r on public.messages for select to authenticated using ((select app.member()) is not null and ((not hidden and not app.blocked(author, (select app.member()))) or (select app.mod())));
create policy r on public.dms for select to authenticated using ((select app.member()) in (sender, recipient));
create policy r on public.awards for select to authenticated using (user_id = (select app.member()) or ((select app.member()) is not null and app.shows_awards(user_id) and not app.blocked(user_id, (select app.member()))));
