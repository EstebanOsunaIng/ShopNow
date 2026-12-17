-- Prepara una tienda con UNA sola unidad para la prueba de concurrencia
-- (la carrera entre dos ventas la ejecuta scripts/db/test-local.sh).
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000cc', 'owner-c@test.example');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000cc"}', false);
select public.create_store('Tienda C', 'tienda-c') as store_c \gset
insert into public.categories (store_id, name, slug) values (:'store_c', 'Única', 'unica') returning id as cat_c \gset
select public.save_product(:'store_c', jsonb_build_object('name', 'Última prenda', 'category_id', :'cat_c', 'sku', 'ULT', 'price', 50000),
  '[{"size":"U","color":"Gris","sku":"ULT-U","initial_stock":1}]'::jsonb);
reset role;
