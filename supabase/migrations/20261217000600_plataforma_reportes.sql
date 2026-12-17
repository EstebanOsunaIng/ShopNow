-- =====================================================================
-- 0600 · Superadministración, reportes y lecturas públicas de la tienda
-- =====================================================================

-- ---------------------------------------------------------------------
-- Superadmin: acceso mínimo, solo agregados y acciones auditadas
-- ---------------------------------------------------------------------
create or replace function public.platform_set_store_status(p_store uuid, p_status public.store_status, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old public.store_status;
begin
  if not app.is_platform_admin() then raise exception using errcode = '42501', message = 'Solo para operadores de la plataforma.'; end if;
  if coalesce(btrim(p_reason), '') = '' then perform app.fail('Indica el motivo.'); end if;
  select status into v_old from public.stores where id = p_store for update;
  if not found then perform app.fail('La tienda no existe.'); end if;
  update public.stores set status = p_status where id = p_store;
  insert into public.platform_audit_events (store_id, actor_id, action, reason)
  values (p_store, auth.uid(), case when p_status = 'suspended' then 'store_suspended' else 'store_activated' end, p_reason);
end $$;

-- Indicadores por tienda para el panel de plataforma. No expone ventas
-- individuales, clientes, costos ni márgenes.
create or replace function public.platform_store_overview()
returns table (
  store_id uuid, name text, slug text, status public.store_status, plan_id text, created_at timestamptz,
  gmv_30d numeric, orders_30d bigint, active_products bigint, users bigint
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not app.is_platform_admin() then raise exception using errcode = '42501', message = 'Solo para operadores de la plataforma.'; end if;
  return query
  select s.id, s.name, s.slug, s.status, s.plan_id, s.created_at,
         coalesce((select sum(total) from public.sales x where x.store_id = s.id and x.status <> 'voided' and x.created_at >= now() - interval '30 days'), 0),
         (select count(*) from public.orders o where o.store_id = s.id and o.created_at >= now() - interval '30 days'),
         (select count(*) from public.products p where p.store_id = s.id and p.status = 'active'),
         (select count(*) from public.store_members m where m.store_id = s.id and m.status = 'active')
  from public.stores s
  order by s.created_at;
end $$;

-- ---------------------------------------------------------------------
-- Reportes (OWNER/ADMIN). Ingresos, utilidad bruta y caja se calculan aparte.
-- ---------------------------------------------------------------------
create or replace function public.report_sales_summary(p_store uuid, p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not app.has_permission(p_store, 'reports.view') then raise exception using errcode = '42501', message = 'No tienes permiso para ver reportes.'; end if;
  with s as (
    select * from public.sales where store_id = p_store and status <> 'voided' and created_at >= p_from and created_at < p_to
  ), items as (
    select i.* from public.sale_items i join s on s.id = i.sale_id
  ), ret as (
    select coalesce(sum(amount), 0) as amount from public.returns where store_id = p_store and created_at >= p_from and created_at < p_to
  )
  select jsonb_build_object(
    'revenue', coalesce((select sum(total) from s), 0),
    'transactions', (select count(*) from s),
    'average_ticket', coalesce((select round(avg(total)) from s), 0),
    'discounts', coalesce((select sum(discount) from s), 0),
    'units', coalesce((select sum(quantity) from items), 0),
    'cost_of_goods', coalesce((select sum(unit_cost * quantity) from items), 0),
    'gross_profit', coalesce((select sum(unit_price * quantity - discount - unit_cost * quantity) from items), 0),
    'returns', (select amount from ret),
    'by_payment_method', coalesce((select jsonb_object_agg(payment_method, amount) from (select payment_method, sum(total) as amount from s group by 1) pm), '{}'::jsonb),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'revenue', amount, 'transactions', n) order by d)
                         from (select (created_at at time zone 'America/Bogota')::date as d, sum(total) as amount, count(*) as n from s group by 1) dd), '[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(t) from (
                         select product_id, product_name, sum(quantity) as units, sum(unit_price * quantity - discount) as revenue
                         from items group by 1, 2 order by 3 desc limit 10) t), '[]'::jsonb)
  ) into r;
  return r;
end $$;

create or replace function public.report_inventory_value(p_store uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not app.has_permission(p_store, 'costs.view') then raise exception using errcode = '42501', message = 'No tienes permiso para ver costos.'; end if;
  return (
    select jsonb_build_object(
      'units', coalesce(sum(v.stock), 0),
      'value_at_cost', coalesce(sum(v.stock * p.cost), 0),
      'value_at_price', coalesce(sum(v.stock * p.price), 0),
      'low_stock_variants', count(*) filter (where v.is_active and v.stock <= v.min_stock)
    )
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.store_id = p_store
  );
end $$;

-- ---------------------------------------------------------------------
-- Tienda virtual: disponibilidad por variante sin revelar reservas ni stock exacto de otros datos
-- ---------------------------------------------------------------------
create or replace function public.storefront_availability(p_store_slug text, p_variant_ids uuid[] default null)
returns table (variant_id uuid, available integer)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.id, greatest(v.stock - app.reserved_quantity(v.id), 0)::integer
  from public.product_variants v
  join public.products p on p.id = v.product_id
  join public.stores s on s.id = v.store_id
  where s.slug = lower(p_store_slug) and s.status <> 'suspended'
    and p.status = 'active' and v.is_active
    and (p_variant_ids is null or v.id = any (p_variant_ids));
$$;
