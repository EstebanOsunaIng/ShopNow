-- =====================================================================
-- 0900 · Planes iniciales (valores del prototipo; precios por confirmar)
-- =====================================================================
insert into public.subscription_plans (id, name, price_monthly, max_users, max_products, storage_gb, features) values
  ('basic',  'Básico',      89000,  2,   300,  2, array['Inventario por variante', 'Punto de venta', 'Tienda virtual']),
  ('growth', 'Crecimiento', 169000, 5,  2000, 10, array['Todo lo del Básico', 'Compras y proveedores', 'Reportes']),
  ('pro',    'Profesional', 289000, 15, 10000, 50, array['Todo lo de Crecimiento', 'Soporte prioritario'])
on conflict (id) do nothing;
