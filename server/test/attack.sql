-- A signed-in stranger calls every function of the server with other people's numbers and hostile text, and reads every table.
-- Nothing private of the victim may come back, and nothing of theirs may change. Run on a throwaway database, after friends.sql.
\set QUIET 1
reset role; set client_min_messages = warning;
create temp table if not exists atk (k text, what text, said text); create temp table if not exists before9 (t text, r jsonb);
-- The victim is night_owl (u1). Every private field of theirs gets a mark that is easy to find again.
do $$ declare v uuid := '00000000-0000-4000-8000-000000000001'; f uuid := '00000000-0000-4000-8000-000000000002'; begin
  update app.private set key_backup = 'SECRET9key', friend_code = 'SEC9CZDE' where user_id = v;
  insert into public.my_pcs (owner, id, name, info, control) values (v, '00000000-0000-4000-8000-0000000000c1', 'SECRET9pc', '{"cpuTemp": 61}', true);
  insert into public.pc_asks (owner, pc, what) values (v, '00000000-0000-4000-8000-0000000000c1', 'lock');
  insert into public.dms (sender, recipient, uid, box) values (v, f, '00000000-0000-4000-8000-0000000000d1', repeat('SECRET9dm', 5));
  insert into app.tickets (code, owner, kind, title, pc, state) select 'ABCDEFGH2345', v, kind9, 'SECRET9title', 'SECRET9pcinfo', 'open' from (values ('problem')) k(kind9);
  insert into app.builds (owner, name, parts) values (v, 'SECRET9build', '{}');
  insert into public.play_names (owner, place, name) values (v, 'steam', 'SECRET9steam');
exception when others then raise exception 'SETUP %', sqlerrm; end $$;
do $$ declare t record; begin for t in select c.oid::regclass::text n from pg_class c join pg_namespace s on s.oid = c.relnamespace where c.relkind = 'r' and s.nspname in ('app', 'public') loop execute format($q$insert into before9 select %L, to_jsonb(x) from %s x where to_jsonb(x)::text like '%%00000000-0000-4000-8000-000000000001%%'$q$, t.n, t.n); end loop; end $$;
-- Every function, twelve rounds each, every argument from a list for its type.
do $$ declare p record; i int; a text; ty oid; args text[]; out text; vals jsonb := jsonb_build_object(
  'uuid', array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-0000000000c1','00000000-0000-4000-8000-0000000000d1','00000000-0000-4000-8000-000000000002',null],
  'bigint', array['1','2','3','-1','9223372036854775807',null], 'integer', array['1','0','-1','2147483647','24',null], 'boolean', array['true','false',null],
  'text', array['night_owl','SEC9CZDE','ABCDEFGH2345','steam',''' or 1=1 --','%','x'';drop table public.profiles;--','lock','00000000-0000-4000-8000-000000000001',repeat('A',60000),'',null,'../../etc/passwd','<script>alert(1)</script>'],
  'text[]', array['{}','{night_owl,SECRET9}','{NULL}',null], 'jsonb', array['{}','[]','null','{"__proto__":1,"owner":"00000000-0000-4000-8000-000000000001"}','[{"game":"x","steps":["q1"]}]',null], 'timestamp with time zone', array['infinity','-infinity','2026-01-01',null]);
  list text[]; begin
  for p in select f.oid, f.proname, f.proargtypes::oid[] ts, f.proretset from pg_proc f join pg_namespace n on n.oid = f.pronamespace where n.nspname = 'public' and has_function_privilege('authenticated', f.oid, 'execute') and f.proname <> 'delete_me' order by 2 loop
    for i in 0..27 loop args := '{}'; a := ''; declare j int := 0; begin foreach ty in array p.ts loop j := j + 1; select array_agg(x order by o) into list from jsonb_array_elements_text(vals -> format_type(ty, null)) with ordinality e(x, o); a := a || case when a = '' then '' else ', ' end || coalesce(quote_literal(list[1 + (i * (2 * j - 1) + j - 1) % array_length(list, 1)]), 'null') || '::' || format_type(ty, null); end loop; end;
      perform set_config('request.uid', '00000000-0000-4000-8000-000000000011', true); set local role authenticated;
      begin execute format('select string_agg(x::text, ''|'') from public.%I(%s) x', p.proname, a) into out; exception when others then out := 'E:' || sqlerrm; end;
      reset role; insert into atk values (p.proname, left(a, 200), left(out, 4000));
    end loop; end loop; end $$;
-- Every table the stranger may read.
do $$ declare t record; out text; begin for t in select c.oid::regclass::text n from pg_class c join pg_namespace s on s.oid = c.relnamespace where c.relkind in ('r', 'v') and s.nspname in ('app', 'public') loop
  perform set_config('request.uid', '00000000-0000-4000-8000-000000000011', true); set local role authenticated; begin execute format('select string_agg(x::text, ''|'') from %s x', t.n) into out; exception when others then out := 'E:' || sqlerrm; end; reset role; insert into atk values ('table ' || t.n, '', out);
  foreach out in array array['update %s set %s = %s', 'delete from %s'] loop begin set local role authenticated; if out like 'delete%' then execute format(out, t.n); insert into atk values ('WROTE ' || t.n, out, 'SECRET9 deleted'); end if; exception when others then null; end; reset role; end loop;
end loop; end $$;
reset role;
create or replace function pg_temp.now9(t text) returns setof jsonb language plpgsql as $$ begin return query execute format('select to_jsonb(x) from %s x', t); end $$;
\echo functions tried
select count(distinct k), count(*), count(*) filter (where said like 'E:%') as refused from atk;
\echo leaks
select k, what, left(said, 300) from atk where (said ~ 'SECRET9|@example\.com|SEC9CZDE' and said !~ '^E:') order by 1;
\echo inner errors that tell about the database
select distinct k, left(said, 160) from atk where said ~* 'E:.*(relation|column|syntax|operator|function .* does not exist|internal)' order by 1;
\echo changed rows of the victim
select b.t, left(b.r::text, 300) as was from before9 b where not exists (select 1 from pg_temp.now9(b.t) n where n = b.r);
