-- Verificaciones estructurales: toda tabla tiene RLS y toda llave foránea
-- tiene un índice que la cubre (salvo las que apuntan a auth.users) (evita escaneos completos en joins y borrados).
\set ON_ERROR_STOP 1
do $$
declare r record; v_missing text := '';
begin
  for r in select tablename from pg_tables where schemaname = 'public' and not rowsecurity loop
    v_missing := v_missing || ' ' || r.tablename;
  end loop;
  if v_missing <> '' then raise exception 'FALLO: tablas sin RLS:%', v_missing; end if;

  for r in
    select c.conrelid::regclass as tbl, c.conname,
           (select string_agg(a.attname, ',' order by k.ord) from unnest(c.conkey) with ordinality k(attnum, ord)
              join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum) as cols
    from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f' and n.nspname = 'public'
      -- Referencias a auth.users (quién hizo qué) solo se usan al borrar un usuario,
      -- algo excepcional: no se indexan para no encarecer cada inserción.
      and c.confrelid <> 'auth.users'::regclass
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid
          -- un índice parcial solo cuenta si su condición es "columna IS NOT NULL"
          and (i.indpred is null or pg_get_expr(i.indpred, i.indrelid) ilike '%is not null%')
          and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
          and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] <@ c.conkey
      )
      -- Las FK compuestas (store_id, x_id) quedan cubiertas por el índice de x_id (único y selectivo)
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid and cardinality(c.conkey) = 2
          and (i.indpred is null or pg_get_expr(i.indpred, i.indrelid) ilike '%is not null%')
          and (i.indkey::int2[])[0] = c.conkey[2]
      )
  loop
    v_missing := v_missing || format(E'\n  %s.%s (%s)', r.tbl, r.conname, r.cols);
  end loop;
  if v_missing <> '' then raise exception 'FALLO: llaves foráneas sin índice:%', v_missing; end if;

  -- Una sola política permisiva por rol y acción (evita evaluar políticas de más)
  for r in
    select tablename, cmd_role from (
      select p.tablename, rl.rolname || '/' || c.cmd as cmd_role
      from pg_policies p, unnest(p.roles) rl(rolname),
           unnest(case when p.cmd = 'ALL' then array['SELECT','INSERT','UPDATE','DELETE'] else array[p.cmd] end) c(cmd)
      where p.schemaname = 'public' and p.permissive = 'PERMISSIVE'
    ) x group by 1, 2 having count(*) > 1
  loop
    v_missing := v_missing || format(E'\n  %s (%s)', r.tablename, r.cmd_role);
  end loop;
  if v_missing <> '' then raise exception 'FALLO: varias políticas permisivas para la misma acción:%', v_missing; end if;
end $$;
\echo '  ✓ 03_indices_y_rls: RLS activo en todas las tablas y llaves foráneas indexadas'
