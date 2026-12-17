-- =====================================================================
-- Seguimiento de pedidos: cada línea devuelve la foto principal del producto
-- (image_path = ruta en el bucket product-images, o null si no tiene fotos).
-- Solo cambia el JSON que entrega public.track_order; firma y permisos iguales.
-- =====================================================================
create or replace function public.track_order(p_store_slug text, p_number text, p_email text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'number', o.number, 'status', o.status, 'created_at', o.created_at, 'total', o.total,
    'delivery_method', o.delivery_method,
    'items', (select jsonb_agg(jsonb_build_object('product_name', i.product_name, 'variant_label', i.variant_label, 'quantity', i.quantity, 'unit_price', i.unit_price,
                                                  'image_path', (select pi.storage_path from public.product_images pi
                                                                  where pi.product_id = i.product_id and pi.store_id = i.store_id
                                                                  order by pi.sort_order, pi.created_at limit 1)))
                from public.order_items i where i.order_id = o.id),
    'history', (select jsonb_agg(jsonb_build_object('status', h.status, 'date', h.created_at) order by h.created_at)
                from public.order_status_history h where h.order_id = o.id)
  )
  from public.orders o
  join public.stores s on s.id = o.store_id
  join public.customers c on c.id = o.customer_id
  where s.slug = lower(p_store_slug) and o.number = upper(p_number) and lower(c.email) = lower(btrim(p_email));
$$;
