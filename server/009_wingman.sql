-- The app is now called RigWingman. Only words people see change, and nobody may pretend to be the team under either name.
update public.channels set grp = 'RigWingman' where grp = 'RigScout';
update public.channels set name = replace(name, 'RigScout', 'RigWingman'), about = replace(about, 'RigScout', 'RigWingman') where name like '%RigScout%' or about like '%RigScout%';
do $$ declare f text := pg_get_functiondef((select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'create_profile')); begin
  if f not like '%(rigscout|%' then raise exception 'create_profile looks different than expected'; end if; execute replace(f, '(rigscout|', '(rigscout|rigwingman|'); end $$;
