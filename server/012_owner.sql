-- The owner's own section, in the app and on the website. Reading only, and counts instead of content: no email addresses, no private messages.
-- Who the owner is gets decided here, by the confirmed email of the sign-in. Nothing a page or an app sends can change it.
alter table app.staff add column if not exists owner boolean not null default false;
create or replace function app.boss() returns boolean language sql stable security definer set search_path = '' as $$
  select app.mod() and exists (select 1 from app.staff s join auth.users u on lower(u.email) = lower(s.email) where s.owner and u.id = app.member() and u.email_confirmed_at is not null)
$$;
revoke execute on function app.boss() from public, anon, authenticated;
create or replace function public.owner_look() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(app.boss(), false) then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_build_object(
    'members', (select count(*) from public.profiles), 'today', (select count(*) from public.profiles where created_at > now() - interval '1 day'), 'week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'online', (select count(*) from public.presence where status <> 'offline' and seen_at > now() - interval '10 minutes'), 'active', (select count(*) from public.presence where seen_at > now() - interval '7 days'),
    'posts', (select count(*) from public.messages where created_at > now() - interval '7 days'), 'videos', (select count(*) from public.videos), 'supporters', (select count(*) from public.profiles where supporter_until > now()),
    'reports', (select count(*) from app.reports where not done), 'tickets', (select count(*) from app.tickets where state = 'open'), 'removals', (select count(*) from app.removals where done_at is null), 'paused', (select count(*) from app.private where banned_until > now()),
    'days', (select jsonb_agg(jsonb_build_object('day', d::date, 'n', (select count(*) from public.profiles p where p.created_at >= d and p.created_at < d + interval '1 day')) order by d) from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d),
    'newest', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select p.id, p.handle::text as handle, p.name, p.avatar, p.xp, p.created_at from public.profiles p order by p.created_at desc limit 8) x),
    'team', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select p.id, p.handle::text as handle, p.name, p.avatar from public.profiles p where p.is_mod order by p.handle limit 50) x),
    'log', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select l.at, l.what, l.hours, (select handle::text from public.profiles where id = l.moderator) as who, (select handle::text from public.profiles where id = l.target) as about from app.mod_log l order by l.id desc limit 12) x));
end $$;
-- Tells an account whether it has this section. Everyone else simply gets no.
create or replace function public.am_owner() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce(app.boss(), false) $$;
do $$ declare f text; begin foreach f in array array['owner_look()', 'am_owner()'] loop execute format('revoke execute on function public.%s from public, anon; grant execute on function public.%s to authenticated', f, f); end loop; end $$;
-- While there is one person on the team, that person is the owner. Later additions are moderators only.
update app.staff set owner = true where (select count(*) from app.staff) = 1;
