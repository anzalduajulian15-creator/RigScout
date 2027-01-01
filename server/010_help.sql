-- Complaints and help requests, saved PC builds, and the shelf of things an account has. New in 8.0.
create table app.tickets (id bigint generated always as identity primary key, code text not null unique, owner uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('problem', 'complaint', 'idea', 'account', 'safety')), title text not null check (char_length(title) between 4 and 90), pc text check (char_length(pc) <= 1500),
  state text not null default 'open' check (state in ('open', 'answered', 'closed')), created_at timestamptz not null default now(), moved_at timestamptz not null default now(), seen boolean not null default true);
create index tickets_owner_idx on app.tickets (owner, id desc); create index tickets_open_idx on app.tickets (moved_at) where state = 'open';
create table app.ticket_notes (id bigint generated always as identity primary key, ticket bigint not null references app.tickets (id) on delete cascade, staff boolean not null, body text not null check (char_length(body) between 1 and 2000), at timestamptz not null default now());
create index ticket_notes_idx on app.ticket_notes (ticket, id);
-- A PC someone planned or wants to keep. Only its owner can read it.
create table app.builds (id bigint generated always as identity primary key, owner uuid not null references public.profiles (id) on delete cascade, name text not null check (char_length(name) between 1 and 40), parts jsonb not null check (jsonb_typeof(parts) = 'object' and pg_column_size(parts) <= 4000), moved_at timestamptz not null default now(), unique (owner, name));
-- What RigWingman offers, and who has it. Rows are added by the owner of the project only. Nothing here takes a payment.
create table app.products (id text primary key check (id ~ '^[a-z0-9-]{2,30}$'), name text not null check (char_length(name) <= 60), about text not null check (char_length(about) <= 200), state text not null default 'soon' check (state in ('soon', 'free', 'owned')), sort int not null default 0);
create table app.owned (owner uuid not null references public.profiles (id) on delete cascade, product text not null references app.products (id) on delete cascade, at timestamptz not null default now(), primary key (owner, product));
create index owned_product_idx on app.owned (product);
insert into app.products (id, name, about, state, sort) values ('rigwingman', 'RigWingman for Windows', 'The full app: PC checkup, fixes, game library and community.', 'free', 1), ('fixer', 'The fixer', 'Finds what is wrong with your PC and fixes it, with or without internet.', 'free', 2), ('supporter', 'Supporter pack', 'Gold-framed avatars, extra emotes and the gold keyboard. Only for looks.', 'owned', 3);
do $$ declare t text; begin foreach t in array array['tickets', 'ticket_notes', 'builds', 'products', 'owned'] loop execute format('alter table app.%I enable row level security; revoke all on app.%I from public, anon, authenticated', t, t); end loop; end $$;

create function public.ticket_open(p_kind text, p_title text, p_body text, p_pc text default null) returns text language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); i bigint; c text; begin
  if char_length(app.clean(p_title)) not between 4 and 90 or char_length(app.clean(p_body)) not between 10 and 2000 then raise exception 'LENGTH'; end if;
  perform app.limit_to(m, 'ticket', 5, '1 day'); if (select count(*) from app.tickets where owner = m and state <> 'closed') >= 10 then raise exception 'WAITING'; end if;
  c := 'RW-' || upper(encode(extensions.gen_random_bytes(4), 'hex'));
  insert into app.tickets (code, owner, kind, title, pc) values (c, m, p_kind, app.clean(p_title), nullif(left(app.clean(p_pc), 1500), '')) returning id into i;
  insert into app.ticket_notes (ticket, staff, body) values (i, false, app.clean(p_body)); return c; end $$;
create function public.my_tickets() returns table (code text, kind text, title text, state text, created_at timestamptz, moved_at timestamptz, fresh boolean) language sql stable security definer set search_path to '' as $$ select t.code, t.kind, t.title, t.state, t.created_at, t.moved_at, not t.seen from app.tickets t where t.owner = app.member() order by t.moved_at desc limit 50 $$;
-- The owner of a ticket and moderators may read and add to it. Anyone else is told it does not exist.
create function app.ticket_for(p_code text, m uuid) returns app.tickets language plpgsql stable security definer set search_path to '' as $$
declare t app.tickets; begin select * into t from app.tickets where code = upper(btrim(p_code)) and (owner = m or app.mod()); if t.id is null then raise exception 'NO_ONE'; end if; return t; end $$;
create function public.ticket_read(p_code text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); t app.tickets := app.ticket_for(p_code, m); begin if t.owner = m and not t.seen then update app.tickets set seen = true where id = t.id; end if;
  return jsonb_build_object('code', t.code, 'kind', t.kind, 'title', t.title, 'state', t.state, 'pc', t.pc, 'mine', t.owner = m, 'who', (select handle from public.profiles where id = t.owner), 'notes', (select jsonb_agg(jsonb_build_object('staff', n.staff, 'body', n.body, 'at', n.at) order by n.id) from app.ticket_notes n where n.ticket = t.id)); end $$;
create function public.ticket_reply(p_code text, p_body text, p_close boolean default false) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); t app.tickets := app.ticket_for(p_code, m); team boolean := t.owner <> m; b text := app.clean(p_body); begin
  if b = '' and not coalesce(p_close, false) then raise exception 'LENGTH'; end if; if not team then perform app.limit_to(m, 'ticketreply', 20, '1 hour'); end if;
  if (select count(*) from app.ticket_notes where ticket = t.id) >= 200 then raise exception 'FULL'; end if;
  if b <> '' then insert into app.ticket_notes (ticket, staff, body) values (t.id, team, left(b, 2000)); end if;
  update app.tickets set state = case when p_close then 'closed' when team then 'answered' else 'open' end, moved_at = now(), seen = not team where id = t.id;
  if team then insert into app.mod_log (moderator, target, what, note) values (m, t.owner, case when p_close then 'closed a ticket' else 'answered a ticket' end, t.code); end if; end $$;
create function public.mod_tickets(p_all boolean default false) returns table (code text, kind text, title text, state text, who text, created_at timestamptz, moved_at timestamptz) language plpgsql stable security definer set search_path to '' as $$ begin if not app.mod() then raise exception 'NOT_ALLOWED'; end if;
  return query select t.code, t.kind, t.title, t.state, p.handle::text, t.created_at, t.moved_at from app.tickets t join public.profiles p on p.id = t.owner where p_all or t.state = 'open' order by (t.state = 'open') desc, (t.kind = 'safety') desc, t.moved_at limit 200; end $$;

create function public.build_save(p_name text, p_parts jsonb) returns bigint language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); i bigint; clean jsonb; begin perform app.limit_to(m, 'build', 40, '1 hour');
  if jsonb_typeof(p_parts) is distinct from 'object' then raise exception 'LENGTH'; end if;
  select coalesce(jsonb_object_agg(k, left(app.clean(v), 120)), '{}') into clean from jsonb_each_text(p_parts) e(k, v) where k in ('gpu', 'cpu', 'ram', 'board', 'disk', 'psu', 'cooler', 'case', 'screen', 'note') and btrim(coalesce(v, '')) <> '';
  if clean = '{}' or app.clean(p_name) = '' then raise exception 'LENGTH'; end if;
  if (select count(*) from app.builds where owner = m and name <> left(app.clean(p_name), 40)) >= 30 then raise exception 'FULL'; end if;
  insert into app.builds (owner, name, parts) values (m, left(app.clean(p_name), 40), clean) on conflict (owner, name) do update set parts = excluded.parts, moved_at = now() returning id into i; return i; end $$;
create function public.my_builds() returns table (id bigint, name text, parts jsonb, moved_at timestamptz) language sql stable security definer set search_path to '' as $$ select b.id, b.name, b.parts, b.moved_at from app.builds b where b.owner = app.member() order by b.moved_at desc $$;
create function public.build_drop(p_id bigint) returns void language plpgsql security definer set search_path to '' as $$ declare m uuid := app.need(); begin delete from app.builds where id = p_id and owner = m; end $$;
create function public.my_products() returns table (id text, name text, about text, state text, mine boolean) language sql stable security definer set search_path to '' as $$ select p.id, p.name, p.about, p.state, p.state = 'free' or exists (select 1 from app.owned o where o.owner = app.member() and o.product = p.id) or (p.id = 'supporter' and app.supports(app.member())) from app.products p where app.member() is not null order by p.sort $$;

-- "Download my data" includes the new things.
do $$ declare f text := pg_get_functiondef('public.export_me()'::regprocedure); begin if f not like '%''friends'', (select%' then raise exception 'export_me looks different than expected'; end if;
  execute replace(f, '''friends'', (select', '''tickets'', (select coalesce(jsonb_agg(jsonb_build_object(''code'', t.code, ''kind'', t.kind, ''title'', t.title, ''state'', t.state, ''pc'', t.pc, ''notes'', (select jsonb_agg(jsonb_build_object(''from'', case when n.staff then ''RigWingman'' else ''me'' end, ''body'', n.body, ''at'', n.at) order by n.id) from app.ticket_notes n where n.ticket = t.id))), ''[]'') from app.tickets t where t.owner = app.me()), ''builds'', (select coalesce(jsonb_agg(jsonb_build_object(''name'', name, ''parts'', parts)), ''[]'') from app.builds where owner = app.me()), ''friends'', (select'); end $$;
do $$ declare f text; begin foreach f in array array['ticket_open(text, text, text, text)', 'my_tickets()', 'ticket_read(text)', 'ticket_reply(text, text, boolean)', 'mod_tickets(boolean)', 'build_save(text, jsonb)', 'my_builds()', 'build_drop(bigint)', 'my_products()'] loop execute format('revoke execute on function public.%s from public, anon; grant execute on function public.%s to authenticated', f, f); end loop; end $$;
revoke execute on function app.ticket_for(text, uuid) from public, anon, authenticated;
select cron.schedule('tidy-tickets', '19 5 * * *', $$ delete from app.tickets where state = 'closed' and moved_at < now() - interval '1 year' $$);
