-- Prueba de humo para un proyecto Supabase real (staging).
-- Crea datos de prueba, verifica aislamiento, stock, ventas, tienda virtual y superadmin,
-- y termina con un error a propósito para REVERTIR todo: el resultado correcto es
-- el mensaje "PRUEBAS OK (se revierte todo): ...". Ejecutar en el editor SQL o con execute_sql.
do $t$
declare
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid(); us uuid := gen_random_uuid(); uo uuid := gen_random_uuid();
  sa uuid; sb uuid; ca uuid; pa uuid; vm uuid; vl uuid; sale uuid; ord jsonb; n int; ok text := '';
  sfx text := substr(md5(random()::text), 1, 6);
begin
  insert into auth.users (id, email) values (ua, 'a-'||sfx||'@test.example'), (ub, 'b-'||sfx||'@test.example'), (us, 's-'||sfx||'@test.example'), (uo, 'o-'||sfx||'@test.example');
  insert into public.platform_admins (user_id) values (uo);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  sa := public.create_store('Prueba A', 'prueba-a-'||sfx);
  insert into public.categories (store_id, name, slug) values (sa, 'Camisas', 'camisas') returning id into ca;
  pa := public.save_product(sa, jsonb_build_object('name','Camisa','category_id',ca,'sku','C1','price',100000,'cost',40000),
        '[{"size":"M","color":"N","sku":"C1M","initial_stock":3},{"size":"L","color":"N","sku":"C1L","initial_stock":1}]');
  select id into vm from public.product_variants where sku='C1M' and store_id=sa;
  select id into vl from public.product_variants where sku='C1L' and store_id=sa;
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  sb := public.create_store('Prueba B', 'prueba-b-'||sfx);
  execute 'reset role';
  insert into public.store_members (store_id, user_id, role) values (sa, us, 'SELLER');

  -- 1. Aislamiento
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ub)::text, true);
  select count(*) into n from public.products where store_id = sa; if n <> 0 then raise exception 'FALLO: B ve productos de A'; end if;
  select count(*) into n from public.audit_logs where store_id = sa; if n <> 0 then raise exception 'FALLO: B ve auditoría de A'; end if;
  update public.products set price = 1 where id = pa; get diagnostics n = row_count; if n <> 0 then raise exception 'FALLO: B editó A'; end if;
  begin perform public.create_sale(sa, jsonb_build_array(jsonb_build_object('variant_id', vm, 'quantity', 1)), 'cash'); raise exception 'FALLO: B vendió en A';
  exception when insufficient_privilege then null; end;
  ok := ok || 'aislamiento ';

  -- 2. Stock solo por movimientos
  perform set_config('request.jwt.claims', json_build_object('sub', ua)::text, true);
  begin update public.product_variants set stock = 99 where id = vm; raise exception 'FALLO: stock editable';
  exception when insufficient_privilege then null; end;
  ok := ok || 'stock ';

  -- 3. Vendedor: sin sobreventa, límite de descuento, sin anular
  perform set_config('request.jwt.claims', json_build_object('sub', us)::text, true);
  begin perform public.create_sale(sa, jsonb_build_array(jsonb_build_object('variant_id', vl, 'quantity', 2)), 'cash'); raise exception 'FALLO: sobreventa';
  exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; end;
  begin perform public.create_sale(sa, jsonb_build_array(jsonb_build_object('variant_id', vm, 'quantity', 1)), 'cash', null, 15); raise exception 'FALLO: descuento';
  exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; end;
  sale := public.create_sale(sa, jsonb_build_array(jsonb_build_object('variant_id', vl, 'quantity', 1)), 'cash', null, 10);
  begin perform public.void_sale(sale, 'x'); raise exception 'FALLO: vendedor anuló';
  exception when insufficient_privilege then null; end;
  ok := ok || 'ventas ';

  -- 4. Anónimo: catálogo sin costo, pedido con reserva
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform cost from public.products limit 1; raise exception 'FALLO: anon ve costo';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.customers limit 1; raise exception 'FALLO: anon ve clientes';
  exception when insufficient_privilege then null; end;
  ord := public.place_order('prueba-a-'||sfx, '{"name":"Ana","email":"ana@cliente.example"}', jsonb_build_array(jsonb_build_object('variant_id', vm, 'quantity', 2)), 'pickup', '', 'transfer');
  select available into n from public.storefront_availability('prueba-a-'||sfx) where variant_id = vm; if n <> 1 then raise exception 'FALLO: reserva (%)', n; end if;
  ok := ok || 'tienda-virtual ';

  -- 5. Superadmin sin datos comerciales
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', uo)::text, true);
  select count(*) into n from public.sales; if n <> 0 then raise exception 'FALLO: superadmin ve ventas'; end if;
  select count(*) into n from public.platform_store_overview() where store_id in (sa, sb); if n <> 2 then raise exception 'FALLO: overview'; end if;
  ok := ok || 'superadmin';

  raise exception 'PRUEBAS OK (se revierte todo): %', ok;
end $t$;
