-- Problem reports from the app. A person chose to send each one, and the app took everything private out first. No account, no address and no PC is stored with it.
create table app.slips (id bigint generated always as identity primary key, sign text not null, version text not null check (version ~ '^\d{1,3}\.\d{1,3}\.\d{1,3}$'), place text not null check (char_length(place) between 1 and 40), what text not null check (char_length(what) between 1 and 400), windows text not null check (char_length(windows) <= 40), times bigint not null default 1, reports int not null default 1, first_at timestamptz not null default now(), last_at timestamptz not null default now(), done_at timestamptz, unique (sign, version));
create index slips_open_idx on app.slips (last_at desc) where done_at is null; alter table app.slips enable row level security; revoke all on app.slips from public, anon, authenticated;
create function public.send_slip(p_version text, p_place text, p_what text, p_windows text, p_times int) returns void language plpgsql security definer set search_path = '' as $$
declare w text := left(app.clean(p_what), 400); s text; begin
  if p_version !~ '^\d{1,3}\.\d{1,3}\.\d{1,3}$' or coalesce(w, '') = '' then raise exception 'BAD_INPUT'; end if;
  s := encode(extensions.digest(coalesce(p_place, '') || '|' || regexp_replace(w, '\d+', '#', 'g'), 'sha256'), 'hex');
  update app.slips set times = times + greatest(1, least(99, coalesce(p_times, 1))), reports = reports + 1, last_at = now(), done_at = null where sign = s and version = p_version; if found then return; end if;
  -- New kinds of problems are limited, so nobody can fill the table.
  if (select count(*) from app.slips where first_at > now() - interval '1 hour') >= 60 or (select count(*) from app.slips) >= 5000 then raise exception 'SLOW_DOWN'; end if;
  insert into app.slips (sign, version, place, what, windows, times) values (s, p_version, left(coalesce(nullif(app.clean(p_place), ''), 'app'), 40), w, left(coalesce(app.clean(p_windows), ''), 40), greatest(1, least(99, coalesce(p_times, 1)))) on conflict (sign, version) do nothing;
end $$;
create function public.owner_slips() returns table (id bigint, version text, place text, what text, windows text, times bigint, reports int, first_at timestamptz, last_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin if not coalesce(app.boss(), false) then raise exception 'NOT_ALLOWED'; end if; return query select s.id, s.version, s.place, s.what, s.windows, s.times, s.reports, s.first_at, s.last_at from app.slips s where s.done_at is null order by s.reports desc, s.last_at desc limit 50; end $$;
create function public.owner_slip_done(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$ begin if not coalesce(app.boss(), false) then raise exception 'NOT_ALLOWED'; end if; update app.slips set done_at = now() where id = p_id; end $$;
revoke execute on function public.send_slip(text, text, text, text, int), public.owner_slips(), public.owner_slip_done(bigint) from public, anon, authenticated;
grant execute on function public.send_slip(text, text, text, text, int) to anon, authenticated; grant execute on function public.owner_slips(), public.owner_slip_done(bigint) to authenticated;
-- Problem reports do not stay forever.
select cron.schedule('tidy-slips', '37 4 * * *', $$ delete from app.slips where last_at < now() - interval '180 days' or done_at < now() - interval '30 days' $$);
