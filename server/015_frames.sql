-- A frame around the avatar. The app decides who has which; it is only a look, and a made-up one is simply not drawn.
alter table public.profiles add column frame text not null default 'none' check (frame ~ '^[a-z]{3,10}$');
create function public.dress_profile(p_banner text, p_tags text[], p_frame text) returns void language plpgsql security definer set search_path to '' as $$
declare m uuid := app.need(); begin perform app.limit_to(m, 'edit', 20, '10 minutes'); update public.profiles set banner = p_banner, frame = coalesce(p_frame, 'none'), tags = coalesce((select array_agg(distinct x) from unnest(p_tags) x), '{}') where id = m; end $$;
revoke execute on function public.dress_profile(text, text[], text) from public, anon, authenticated; grant execute on function public.dress_profile(text, text[], text) to authenticated;
