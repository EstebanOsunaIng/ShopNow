-- Pruebas de aislamiento entre tiendas, permisos por rol e inventario.
-- Se ejecutan con scripts/db/test-local.sh sobre una base desechable.
-- Cada bloque falla con "FALLO: ..." si una regla no se cumple.

\set ON_ERROR_STOP 1

-- ---------------------------------------------------------------------
-- Utilidades de prueba
-- ---------------------------------------------------------------------
create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', 'authenticated')::text end, false);
end $$;

-- Ejecuta p_sql y exige que falle con un mensaje que contenga p_expected.
create function pg_temp.expect_error(p_sql text, p_expected text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(lower(p_expected) in lower(sqlerrm)) = 0 then
      raise exception 'FALLO: "%" falló con "%" y se esperaba "%"', p_sql, sqlerrm, p_expected;
    end if;
    return;
  end;
  raise exception 'FALLO: se esperaba error "%" en: %', p_expected, p_sql;
end $$;

create function pg_temp.check(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FALLO: %', p_message; end if;
end $$;

grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------------
-- Datos: dos tiendas (A y B), un vendedor en A y un operador de plataforma
-- ---------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner-a@test.example'),
  ('00000000-0000-0000-0000-00000000000b', 'owner-b@test.example'),
  ('00000000-0000-0000-0000-0000000000c1', 'seller-a@test.example'),
  ('00000000-0000-0000-0000-0000000000ff', 'ops@test.example');
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-0000000000ff');

select pg_temp.check((select count(*) from public.user_profiles) = 4, 'el perfil se crea al registrar el usuario');

set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select public.create_store('Tienda A', 'tienda-a') as store_a \gset
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select public.create_store('Tienda B', 'tienda-b') as store_b \gset
reset role;

-- El vendedor se agrega con service_role (en producción: invitación desde el servidor)
insert into public.store_members (store_id, user_id, role) values (:'store_a', '00000000-0000-0000-0000-0000000000c1', 'SELLER');

set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.categories (store_id, name, slug) values (:'store_a', 'Camisas', 'camisas') returning id as cat_a \gset
select public.save_product(:'store_a',
  jsonb_build_object('name', 'Camisa lino', 'category_id', :'cat_a', 'sku', 'CAM-1', 'price', 100000, 'cost', 40000),
  '[{"size":"M","color":"Negro","sku":"CAM-1-M-N","barcode":"770001","initial_stock":3},
    {"size":"L","color":"Negro","sku":"CAM-1-L-N","initial_stock":1}]'::jsonb) as prod_a \gset
select id as var_m from public.product_variants where sku = 'CAM-1-M-N' \gset
select id as var_l from public.product_variants where sku = 'CAM-1-L-N' \gset

select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.categories (store_id, name, slug) values (:'store_b', 'Jeans', 'jeans') returning id as cat_b \gset
select public.save_product(:'store_b',
  jsonb_build_object('name', 'Jean B', 'category_id', :'cat_b', 'sku', 'JB-1', 'price', 90000, 'cost', 30000),
  '[{"size":"32","color":"Azul","sku":"JB-1-32","initial_stock":5}]'::jsonb) as prod_b \gset

-- ---------------------------------------------------------------------
-- 1. Aislamiento entre tiendas
-- ---------------------------------------------------------------------
select pg_temp.check((select count(*) from public.products) = 1, 'B solo ve sus productos');
select pg_temp.check((select count(*) from public.products where store_id = :'store_a') = 0, 'B no ve productos de A');
select pg_temp.check((select count(*) from public.inventory_movements where store_id = :'store_a') = 0, 'B no ve movimientos de A');
select pg_temp.check((select count(*) from public.audit_logs where store_id = :'store_a') = 0, 'B no ve auditoría de A');
select pg_temp.check((select count(*) from public.store_members where store_id = :'store_a') = 0, 'B no ve el equipo de A');
update public.products set price = 1 where id = :'prod_a';
select pg_temp.expect_error(format('insert into public.categories (store_id, name, slug) values (%L, %L, %L)', :'store_a', 'X', 'x'), 'row-level security');
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L)', :'store_a', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 1)), 'cash'), 'permiso');
select pg_temp.expect_error(format('select public.register_inventory_movement(%L, %L, %L::jsonb, %L)', :'store_a', 'entry', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 10)), 'x'), 'permiso');
-- Referencia cruzada: producto de B con categoría de A
select pg_temp.expect_error(format('select public.save_product(%L, %L::jsonb, %L::jsonb)', :'store_b',
  json_build_object('name', 'X', 'category_id', :'cat_a', 'sku', 'X-1', 'price', 1), '[{"size":"S","color":"R","sku":"X-1-S"}]'), 'categoría no existe');
-- Movimiento de B apuntando a una variante de A
select pg_temp.expect_error(format('select public.register_inventory_movement(%L, %L, %L::jsonb, %L)', :'store_b', 'entry', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 10)), 'x'), 'no existe');
reset role;
select pg_temp.check((select price from public.products where id = :'prod_a') = 100000, 'B no pudo cambiar el precio de A');

-- ---------------------------------------------------------------------
-- 2. Acceso anónimo (tienda virtual)
-- ---------------------------------------------------------------------
set role anon;
select pg_temp.act_as(null);
select pg_temp.check((select count(*) from (select id, name, price from public.products) p) = 2, 'anónimo ve el catálogo activo');
select pg_temp.expect_error('select cost from public.products', 'permission denied');
select pg_temp.expect_error('select stock from public.product_variants', 'permission denied');
select pg_temp.expect_error('select tax_id from public.store_settings', 'permission denied');
select pg_temp.expect_error('select * from public.customers', 'permission denied');
select pg_temp.expect_error('select * from public.sales', 'permission denied');
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L)', :'store_a', '[]', 'cash'), 'permission denied');
select pg_temp.check((select available from public.storefront_availability('tienda-a') where variant_id = :'var_m') = 3, 'disponibilidad pública');
reset role;

-- ---------------------------------------------------------------------
-- 3. El stock solo cambia con movimientos
-- ---------------------------------------------------------------------
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error(format('update public.product_variants set stock = 99 where id = %L', :'var_m'), 'permission denied');
select pg_temp.expect_error(format('insert into public.inventory_movements (store_id, variant_id, type, quantity, reason) values (%L, %L, %L, 5, %L)', :'store_a', :'var_m', 'entry', 'x'), 'permission denied');
select pg_temp.check((select count(*) from public.inventory_movements where variant_id = :'var_m') = 1, 'el stock inicial dejó un movimiento');
select pg_temp.check((select balance_after from public.inventory_movements where variant_id = :'var_m') = 3, 'saldo después del movimiento');
reset role;
select pg_temp.expect_error(format('delete from public.inventory_movements where variant_id = %L', :'var_m'), 'histórico');
select pg_temp.expect_error('delete from public.audit_logs', 'histórico');

-- ---------------------------------------------------------------------
-- 4. Ventas: sin sobreventa y descuentos por rol
-- ---------------------------------------------------------------------
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L)', :'store_a', json_build_array(json_build_object('variant_id', :'var_l', 'quantity', 2)), 'cash'), 'sin existencias');
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L, null, 15)', :'store_a', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 1)), 'cash'), 'descuento máximo');
select public.create_sale(:'store_a', json_build_array(json_build_object('variant_id', :'var_l', 'quantity', 1))::jsonb, 'cash', null, 10) as sale_l \gset
select pg_temp.check((select stock from public.product_variants where id = :'var_l') = 0, 'la venta descontó el stock');
select pg_temp.check((select total from public.sales where id = :'sale_l') = 90000, 'descuento del 10 %');
select pg_temp.check((select product_name || '|' || unit_price || '|' || unit_cost from public.sale_items where sale_id = :'sale_l') = 'Camisa lino|100000.00|40000.00', 'snapshot de la línea');
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L)', :'store_a', json_build_array(json_build_object('variant_id', :'var_l', 'quantity', 1)), 'cash'), 'sin existencias');
-- El vendedor no anula, no ajusta inventario, no ve compras
select pg_temp.expect_error(format('select public.void_sale(%L, %L)', :'sale_l', 'error'), 'permiso');
select pg_temp.expect_error(format('select public.register_inventory_movement(%L, %L, %L::jsonb, %L)', :'store_a', 'entry', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 1)), 'x'), 'permiso');
select pg_temp.check((select count(*) from public.inventory_movements) = 0, 'el vendedor no ve movimientos de inventario');
-- Cambio de precio posterior no altera la venta
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
update public.products set price = 120000 where id = :'prod_a';
select pg_temp.check((select unit_price from public.sale_items where sale_id = :'sale_l') = 100000, 'la venta conserva el precio histórico');
select pg_temp.check(exists (select 1 from public.audit_logs where action = 'product.price_changed' and entity_id = :'prod_a'), 'el cambio de precio quedó auditado');
-- Anulación por el propietario: devuelve stock y no borra la venta
select public.void_sale(:'sale_l', 'Error de digitación');
select pg_temp.check((select stock from public.product_variants where id = :'var_l') = 1, 'la anulación devolvió el stock');
select pg_temp.check((select status from public.sales where id = :'sale_l') = 'voided', 'la venta quedó anulada, no borrada');
reset role;

-- ---------------------------------------------------------------------
-- 5. Pedidos en línea y reservas
-- ---------------------------------------------------------------------
set role anon;
select pg_temp.act_as(null);
select (public.place_order('tienda-a', '{"name":"Ana","email":"ana@cliente.example","phone":"300"}'::jsonb,
        json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 2))::jsonb, 'pickup', '', 'transfer')) ->> 'order_id' as order_1 \gset
select pg_temp.check((select available from public.storefront_availability('tienda-a') where variant_id = :'var_m') = 1, 'el pedido reservó 2 unidades');
select pg_temp.expect_error(format('select public.place_order(%L, %L::jsonb, %L::jsonb, %L, %L, %L)', 'tienda-a', '{"name":"Luis","email":"luis@cliente.example"}',
  json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 2)), 'pickup', '', 'cash'), 'solo quedan 1');
select pg_temp.check((public.track_order('tienda-a', (select 'P-0001'), 'ANA@cliente.example') ->> 'status') = 'pending', 'seguimiento por número y correo');
select pg_temp.check(public.track_order('tienda-a', 'P-0001', 'otro@cliente.example') is null, 'el seguimiento exige el correo correcto');
reset role;
-- La consulta del pedido trae la foto principal de cada prenda (o null si no tiene)
select pg_temp.check((public.track_order('tienda-a', 'P-0001', 'ana@cliente.example') -> 'items' -> 0 ->> 'image_path') is null, 'sin fotos, la línea no trae imagen');
insert into public.product_images (store_id, product_id, storage_path, sort_order)
  select v.store_id, v.product_id, v.store_id::text || '/' || v.product_id::text || '/segunda.jpg', 1 from public.product_variants v where v.id = :'var_m';
insert into public.product_images (store_id, product_id, storage_path, sort_order)
  select v.store_id, v.product_id, v.store_id::text || '/' || v.product_id::text || '/principal.jpg', 0 from public.product_variants v where v.id = :'var_m';
set role anon;
select pg_temp.act_as(null);
select pg_temp.check((public.track_order('tienda-a', 'P-0001', 'ana@cliente.example') -> 'items' -> 0 ->> 'image_path') like '%/principal.jpg', 'la consulta del pedido trae la foto principal');
reset role;

set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c1');
-- El POS no puede vender las unidades reservadas
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L)', :'store_a', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 2)), 'cash'), 'sin existencias');
select pg_temp.expect_error(format('select public.transition_order(%L, %L)', :'order_1', 'cancelled'), 'permiso');
select pg_temp.expect_error(format('select public.transition_order(%L, %L)', :'order_1', 'delivered'), 'no se puede pasar');
select public.transition_order(:'order_1', 'confirmed', 'Pago recibido');
select pg_temp.check((select bool_and(expires_at is null) from public.stock_reservations where order_id = :'order_1' and status = 'active'), 'la reserva quedó firme');
select public.transition_order(:'order_1', 'preparing');
select public.transition_order(:'order_1', 'ready');
select public.transition_order(:'order_1', 'delivered');
select pg_temp.check((select stock from public.product_variants where id = :'var_m') = 1, 'la entrega descontó el stock');
select pg_temp.check((select count(*) from public.sales where order_id = :'order_1' and channel = 'online') = 1, 'la entrega creó la venta');
select pg_temp.check(not exists (select 1 from public.stock_reservations where order_id = :'order_1' and status = 'active'), 'la reserva se convirtió');
select pg_temp.check((select count(*) from public.order_status_history where order_id = :'order_1') = 5, 'historial de estados completo');
reset role;

-- Reserva vencida: se libera y deja de contar
set role anon;
select (public.place_order('tienda-a', '{"name":"Ana","email":"ana@cliente.example"}'::jsonb,
        json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 1))::jsonb, 'delivery', 'Calle 1', 'cash')) ->> 'order_id' as order_2 \gset
reset role;
select pg_temp.check((select count(*) from public.customers where store_id = :'store_a') = 1, 'el cliente se reutiliza por correo');
select pg_temp.check((select shipping from public.orders where id = :'order_2') = 12000, 'costo de envío desde la configuración');
update public.stock_reservations set expires_at = now() - interval '1 minute' where order_id = :'order_2';
select pg_temp.check(app.release_expired_reservations() = 1, 'se liberó la reserva vencida');
select pg_temp.check((select available from public.storefront_availability('tienda-a') where variant_id = :'var_m') = 1, 'la unidad vuelve a estar disponible');

-- ---------------------------------------------------------------------
-- 6. Devoluciones, caja y compras
-- ---------------------------------------------------------------------
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select public.open_cash_session(:'store_a', 50000);
select pg_temp.expect_error(format('select public.open_cash_session(%L, 1)', :'store_a'), 'ya hay una caja abierta');
select public.register_inventory_movement(:'store_a', 'entry', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 4))::jsonb, 'Conteo') ;
select public.create_sale(:'store_a', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 3))::jsonb, 'cash', null, 0, 400000) as sale_m \gset
select public.create_return(:'sale_m', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 1, 'condition', 'damaged'))::jsonb, 'Talla incorrecta', 'cash');
select pg_temp.check((select status from public.sales where id = :'sale_m') = 'partially_returned', 'devolución parcial');
select pg_temp.check((select stock from public.product_variants where id = :'var_m') = 2, 'prenda dañada: entra y sale del inventario');
select pg_temp.expect_error(format('select public.create_return(%L, %L::jsonb, %L, %L)', :'sale_m', json_build_array(json_build_object('variant_id', :'var_m', 'quantity', 3)), 'x', 'cash'), 'solo puedes devolver 2');
select public.add_cash_movement(:'store_a', 'expense', 10000, 'Bolsas');
-- Esperado: 50.000 base + 360.000 venta − 120.000 devolución − 10.000 gasto = 280.000
select pg_temp.check(public.close_cash_session(:'store_a', 280000) = 0, 'cuadre de caja');

insert into public.suppliers (store_id, name) values (:'store_a', 'Textiles SAS') returning id as sup_a \gset
select public.create_purchase(:'store_a', :'sup_a', json_build_array(json_build_object('variant_id', :'var_l', 'quantity', 5, 'unit_cost', 38000))::jsonb, null, '', true) as pur_a \gset
select id as pur_item from public.purchase_items where purchase_id = :'pur_a' \gset
select public.receive_purchase(:'pur_a', json_build_object(:'pur_item', 2)::jsonb, 'Primera entrega');
select pg_temp.check((select status from public.purchases where id = :'pur_a') = 'partial', 'recepción parcial');
select pg_temp.expect_error(format('select public.receive_purchase(%L, %L::jsonb)', :'pur_a', json_build_object(:'pur_item', 4)), 'no puedes recibir más');
select public.receive_purchase(:'pur_a', json_build_object(:'pur_item', 3)::jsonb);
select pg_temp.check((select status from public.purchases where id = :'pur_a') = 'received', 'recepción completa');
select pg_temp.check((select stock from public.product_variants where id = :'var_l') = 6, 'la compra incrementó el stock');
select pg_temp.check((public.report_sales_summary(:'store_a', now() - interval '1 day', now() + interval '1 day') ->> 'transactions')::int = 2, 'reporte: ventas no anuladas');

-- Seguridad del equipo
select id as seller_member from public.store_members where user_id = '00000000-0000-0000-0000-0000000000c1' \gset
select id as owner_member from public.store_members where user_id = '00000000-0000-0000-0000-00000000000a' \gset
select pg_temp.expect_error(format('select public.update_store_member(%L, %L)', :'owner_member', 'SELLER'), 'propio');
select pg_temp.expect_error(format('select public.update_store_member(%L, %L)', :'seller_member', 'OWNER'), 'propiedad');
select public.update_store_member(:'seller_member', 'ADMIN');
reset role;

-- ---------------------------------------------------------------------
-- 7. Superadmin: solo agregados; suspender deja la tienda en solo lectura
-- ---------------------------------------------------------------------
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000ff');
select pg_temp.check((select count(*) from public.sales) = 0, 'el superadmin no lee ventas');
select pg_temp.check((select count(*) from public.customers) = 0, 'el superadmin no lee clientes');
select pg_temp.check((select count(*) from public.products) = 0, 'el superadmin no lee productos');
select pg_temp.check((select count(*) from public.platform_store_overview()) = 2, 'el superadmin ve agregados por tienda');
select public.platform_set_store_status(:'store_a', 'suspended', 'Falta de pago');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error('select public.platform_store_overview()', 'plataforma');
select pg_temp.expect_error(format('select public.create_sale(%L, %L::jsonb, %L)', :'store_a', json_build_array(json_build_object('variant_id', :'var_l', 'quantity', 1)), 'cash'), 'suspendida');
select pg_temp.check((select count(*) from public.sales) > 0, 'una tienda suspendida conserva la lectura');
select pg_temp.check(exists (select 1 from public.platform_audit_events where store_id = :'store_a'), 'el propietario ve el motivo de la suspensión');
reset role;
set role anon;
select pg_temp.act_as(null);
select pg_temp.check((select count(*) from public.products where store_id = :'store_a') = 0, 'la tienda suspendida no aparece en el catálogo público');
select pg_temp.expect_error(format('select public.place_order(%L, %L::jsonb, %L::jsonb, %L, %L, %L)', 'tienda-a', '{"name":"X","email":"x@x.example"}',
  json_build_array(json_build_object('variant_id', :'var_l', 'quantity', 1)), 'pickup', '', 'cash'), 'no está recibiendo pedidos');
reset role;

\echo '  ✓ 01_reglas_y_aislamiento: todas las verificaciones pasaron'
