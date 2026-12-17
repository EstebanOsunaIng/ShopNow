-- =====================================================================
-- 1000 · Ajustes tras el asesor de seguridad y rendimiento de Supabase
-- =====================================================================

-- search_path fijo también en las funciones utilitarias (lint 0011).
alter function app.touch_updated_at() set search_path = '';
alter function app.fail(text) set search_path = '';
alter function app.block_mutation() set search_path = '';
alter function app.block_sale_delete() set search_path = '';
alter function app.round_cop(numeric) set search_path = '';
alter function app.order_transition_allowed(public.order_status, public.order_status) set search_path = '';

-- Una política por acción: "FOR ALL" se sumaba a la de lectura y PostgreSQL
-- evaluaba ambas en cada SELECT (lint 0006).
drop policy images_write on public.product_images;
create policy images_insert on public.product_images for insert to authenticated
  with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));
create policy images_update on public.product_images for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));
create policy images_delete on public.product_images for delete to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('catalog.manage'))::uuid[]));

drop policy addresses_write on public.customer_addresses;
create policy addresses_insert on public.customer_addresses for insert to authenticated
  with check (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]));
create policy addresses_update on public.customer_addresses for update to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]))
  with check (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]));
create policy addresses_delete on public.customer_addresses for delete to authenticated
  using (store_id = any ((select app.my_writable_store_ids_with('customers.manage'))::uuid[]));

-- El único índice sobre cash_sessions.register_id era parcial (solo sesiones abiertas).
create index cash_sessions_register_idx on public.cash_sessions (register_id, opened_at desc);
-- Índices completos para llaves foráneas que solo tenían índices parciales.
create index products_category_idx on public.products (category_id);
create index stock_reservations_variant_idx on public.stock_reservations (variant_id);
