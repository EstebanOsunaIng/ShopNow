-- =====================================================================
-- 0700 · Row Level Security y privilegios
--
-- Modelo:
--   * anon          → solo catálogo público (columnas sin costos ni datos internos)
--                      y las RPC place_order / track_order / storefront_availability.
--   * authenticated → solo filas de las tiendas donde es miembro activo; permisos
--                      por rol vía app.my_store_ids_with('<permiso>').
--   * Escrituras críticas (stock, ventas, caja, pedidos, compras) SOLO por RPC.
--   * El catálogo público debe leerse con el cliente anónimo desde el servidor
--     (sin sesión): las políticas públicas aplican al rol anon.
--
-- Rendimiento: las políticas usan "store_id = any ((select app.my_store_ids())::uuid[])",
-- que PostgreSQL evalúa una sola vez por consulta (InitPlan) en lugar de por fila.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funciones de conjunto para políticas
-- ---------------------------------------------------------------------
create or replace function app.my_store_ids() returns uuid[]
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(store_id), '{}') from public.store_members where user_id = auth.uid() and status = 'active';
$$;

create or replace function app.my_store_ids_with(p_permission text) returns uuid[]
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(m.store_id), '{}') from public.store_members m
  join public.role_permissions rp on rp.role = m.role and rp.permission = p_permission
  where m.user_id = auth.uid() and m.status = 'active';
$$;

-- Tiendas que pueden escribir con ese permiso (excluye suspendidas).
create or replace function app.my_writable_store_ids_with(p_permission text) returns uuid[]
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(m.store_id), '{}') from public.store_members m
  join public.role_permissions rp on rp.role = m.role and rp.permission = p_permission
  join public.stores s on s.id = m.store_id and s.status <> 'suspended'
  where m.user_id = auth.uid() and m.status = 'active';
$$;

create or replace function app.public_store_ids() returns uuid[]
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(id), '{}') from public.stores where status <> 'suspended';
$$;

-- ---------------------------------------------------------------------
-- Activar RLS en todas las tablas del esquema public
-- ---------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Privilegios: se parte de cero (Supabase concede todo por defecto)
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;
-- Objetos futuros: nada se expone sin un GRANT explícito.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Funciones usadas dentro de políticas (se ejecutan con el rol del usuario)
grant execute on function
  app.my_store_ids(), app.my_store_ids_with(text), app.my_writable_store_ids_with(text),
  app.public_store_ids(), app.is_platform_admin(), app.is_member(uuid), app.has_permission(uuid, text)
to anon, authenticated;

-- ---------------------------------------------------------------------
-- Plataforma
-- ---------------------------------------------------------------------
grant select on public.subscription_plans to anon, authenticated;
create policy plans_read on public.subscription_plans for select to anon, authenticated using (is_active or (select app.is_platform_admin()));

grant select (id, slug, name, status, currency, timezone) on public.stores to anon;
grant select on public.stores to authenticated;
grant update (name) on public.stores to authenticated;
create policy stores_public_read on public.stores for select to anon using (status <> 'suspended');
create policy stores_member_read on public.stores for select to authenticated
  using (id = any ((select app.my_store_ids())::uuid[]) or (select app.is_platform_admin()));
create policy stores_update on public.stores for update to authenticated
  using (id = any ((select app.my_writable_store_ids_with('settings.manage'))::uuid[]))
  with check (id = any ((select app.my_writable_store_ids_with('settings.manage'))::uuid[]));

grant select (store_id, tagline, description, city, address, phone, email, whatsapp, brand_color, logo_path, shipping_fee) on public.store_settings to anon;
grant select on public.store_settings to authenticated;
grant update (tagline, description, city, address, phone, email, whatsapp, tax_id, brand_color, logo_path,
              seller_discount_limit, max_discount, reservation_minutes, shipping_fee) on public.store_settings to authenticated;
create policy settings_public_read on public.store_settings for select to anon using (store_id = any ((select app.public_store_ids())::uuid[]));
create policy settings_member_read on public.store_settings for select to authenticated
  using (store_id = any ((select app.my_store_ids())::uuid[]) or (select app.is_platform_admin()));
create policy settings_update on public.store_settings for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('settings.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('settings.manage'))::uuid[]));

grant select on public.user_profiles to authenticated;
grant update (full_name, phone) on public.user_profiles to authenticated;
create policy profiles_read on public.user_profiles for select to authenticated using (
  id = (select auth.uid())
  or id in (select m.user_id from public.store_members m where m.store_id = any ((select app.my_store_ids())::uuid[]))
);
create policy profiles_update_own on public.user_profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.platform_admins to authenticated;
create policy platform_admins_self on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));

grant select on public.store_members to authenticated;
create policy members_read on public.store_members for select to authenticated
  using (store_id = any ((select app.my_store_ids())::uuid[]) or (select app.is_platform_admin()));

grant select on public.role_permissions to authenticated;
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

grant select on public.subscriptions, public.subscription_events to authenticated;
create policy subscriptions_read on public.subscriptions for select to authenticated
  using (store_id = any ((select app.my_store_ids_with('billing.manage'))::uuid[]) or (select app.is_platform_admin()));
create policy subscription_events_read on public.subscription_events for select to authenticated
  using (store_id = any ((select app.my_store_ids_with('billing.manage'))::uuid[]) or (select app.is_platform_admin()));

grant select on public.audit_logs to authenticated;
create policy audit_read on public.audit_logs for select to authenticated
  using (store_id = any ((select app.my_store_ids_with('audit.view'))::uuid[]));

grant select on public.platform_audit_events to authenticated;
create policy platform_audit_read on public.platform_audit_events for select to authenticated
  using ((select app.is_platform_admin()) or store_id = any ((select app.my_store_ids_with('billing.manage'))::uuid[]));

-- store_counters: sin acceso directo (solo funciones internas).

-- ---------------------------------------------------------------------
-- Catálogo e inventario
-- ---------------------------------------------------------------------
grant select (id, store_id, name, slug, description, sort_order) on public.categories to anon;
grant select, insert, update, delete on public.categories to authenticated;
create policy categories_public_read on public.categories for select to anon using (store_id = any ((select app.public_store_ids())::uuid[]));
create policy categories_member_read on public.categories for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy categories_insert on public.categories for insert to authenticated with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));
create policy categories_update on public.categories for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));
create policy categories_delete on public.categories for delete to authenticated using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));

-- Productos: el anónimo nunca ve "cost". Altas con variantes: RPC save_product.
grant select (id, store_id, category_id, name, description, sku, price, status, featured, glyph, created_at) on public.products to anon;
grant select on public.products to authenticated;
grant update (category_id, name, description, sku, price, cost, status, featured, glyph) on public.products to authenticated;
create policy products_public_read on public.products for select to anon using (status = 'active' and store_id = any ((select app.public_store_ids())::uuid[]));
create policy products_member_read on public.products for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy products_update on public.products for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));

grant select (id, store_id, product_id, storage_path, alt, sort_order) on public.product_images to anon;
grant select, insert, update, delete on public.product_images to authenticated;
create policy images_public_read on public.product_images for select to anon using (store_id = any ((select app.public_store_ids())::uuid[]));
create policy images_member_read on public.product_images for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy images_write on public.product_images for all to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));

-- Variantes: "stock" no se puede escribir directamente (solo por movimientos).
grant select (id, store_id, product_id, size, color, color_hex, sku, is_active) on public.product_variants to anon;
grant select on public.product_variants to authenticated;
grant update (size, color, color_hex, sku, barcode, min_stock, is_active) on public.product_variants to authenticated;
create policy variants_public_read on public.product_variants for select to anon using (is_active and store_id = any ((select app.public_store_ids())::uuid[]));
create policy variants_member_read on public.product_variants for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy variants_update on public.product_variants for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));

grant select on public.inventory_movements to authenticated;
create policy movements_read on public.inventory_movements for select to authenticated using (store_id = any ((select app.my_store_ids_with('inventory.manage'))::uuid[]));

grant select on public.stock_reservations to authenticated;
create policy reservations_read on public.stock_reservations for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));

-- ---------------------------------------------------------------------
-- Compras
-- ---------------------------------------------------------------------
grant select, insert, update on public.suppliers to authenticated;
create policy suppliers_read on public.suppliers for select to authenticated using (store_id = any ((select app.my_store_ids_with('purchases.manage'))::uuid[]));
create policy suppliers_insert on public.suppliers for insert to authenticated with check (store_id = any ((select app.my_writable_store_ids_with('purchases.manage'))::uuid[]));
create policy suppliers_update on public.suppliers for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('purchases.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('purchases.manage'))::uuid[]));

grant select on public.purchases, public.purchase_items, public.purchase_receipts, public.purchase_receipt_items to authenticated;
create policy purchases_read on public.purchases for select to authenticated using (store_id = any ((select app.my_store_ids_with('purchases.manage'))::uuid[]));
create policy purchase_items_read on public.purchase_items for select to authenticated using (store_id = any ((select app.my_store_ids_with('purchases.manage'))::uuid[]));
create policy purchase_receipts_read on public.purchase_receipts for select to authenticated using (store_id = any ((select app.my_store_ids_with('purchases.manage'))::uuid[]));
create policy purchase_receipt_items_read on public.purchase_receipt_items for select to authenticated using (store_id = any ((select app.my_store_ids_with('purchases.manage'))::uuid[]));

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
grant select, insert, update on public.customers to authenticated;
create policy customers_read on public.customers for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy customers_insert on public.customers for insert to authenticated with check (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]));
create policy customers_update on public.customers for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]));

grant select, insert, update, delete on public.customer_addresses to authenticated;
create policy addresses_read on public.customer_addresses for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy addresses_write on public.customer_addresses for all to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]));

-- ---------------------------------------------------------------------
-- Caja, ventas, devoluciones y pedidos: lectura para miembros; escritura por RPC
-- ---------------------------------------------------------------------
grant select on public.cash_registers to authenticated;
grant insert, update (name, is_active) on public.cash_registers to authenticated;
create policy registers_read on public.cash_registers for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]));
create policy registers_insert on public.cash_registers for insert to authenticated with check (store_id = any ((select app.my_writable_store_ids_with('cash.manage'))::uuid[]));
create policy registers_update on public.cash_registers for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('cash.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('cash.manage'))::uuid[]));

do $$
declare t text;
begin
  foreach t in array array['cash_sessions', 'cash_movements', 'sales', 'sale_items', 'payments', 'returns', 'return_items',
                           'orders', 'order_items', 'order_status_history'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (store_id = any ((select app.my_store_ids())::uuid[]))', t || '_member_read', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- RPC expuestas
-- ---------------------------------------------------------------------
grant execute on function
  public.create_store(text, text, text),
  public.update_store_member(uuid, public.store_role, public.member_status),
  public.save_product(uuid, jsonb, jsonb, uuid),
  public.register_inventory_movement(uuid, public.movement_type, jsonb, text, text),
  public.create_purchase(uuid, uuid, jsonb, date, text, boolean),
  public.set_purchase_status(uuid, public.purchase_status),
  public.receive_purchase(uuid, jsonb, text),
  public.create_sale(uuid, jsonb, public.payment_method, uuid, numeric, numeric),
  public.void_sale(uuid, text),
  public.create_return(uuid, jsonb, text, public.payment_method),
  public.open_cash_session(uuid, numeric, uuid),
  public.add_cash_movement(uuid, public.cash_movement_type, numeric, text),
  public.close_cash_session(uuid, numeric),
  public.transition_order(uuid, public.order_status, text),
  public.platform_set_store_status(uuid, public.store_status, text),
  public.platform_store_overview(),
  public.report_sales_summary(uuid, timestamptz, timestamptz),
  public.report_inventory_value(uuid)
to authenticated;

grant execute on function
  public.place_order(text, jsonb, jsonb, public.delivery_method, text, public.payment_method, text),
  public.track_order(text, text, text),
  public.storefront_availability(text, uuid[])
to anon, authenticated;

-- service_role (solo servidor): acceso completo para tareas administrativas e invitaciones.
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant execute on all functions in schema app to service_role;
