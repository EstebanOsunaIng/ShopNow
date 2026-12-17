-- =====================================================================
-- 0500 · Pedidos en línea y reservas
-- Un pedido pendiente NO es una venta: reserva unidades con vencimiento.
-- Al confirmarlo la reserva queda firme; al entregarlo se convierte en venta.
-- =====================================================================

create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'ready', 'shipped', 'delivered', 'cancelled');
create type public.delivery_method as enum ('pickup', 'delivery');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  number text not null,
  customer_id uuid not null,
  status public.order_status not null default 'pending',
  delivery_method public.delivery_method not null,
  address text not null default '',
  payment_method public.payment_method not null,
  notes text not null default '',
  subtotal numeric(14,2) not null check (subtotal >= 0),
  shipping numeric(14,2) not null default 0 check (shipping >= 0),
  total numeric(14,2) not null check (total >= 0),
  sale_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id),
  unique (store_id, number),
  check (total = subtotal + shipping),
  check (delivery_method = 'pickup' or length(btrim(address)) > 0),
  foreign key (store_id, customer_id) references public.customers (store_id, id) on delete restrict,
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict
);
-- Bandeja de pedidos: por tienda y estado, los más recientes primero.
create index orders_store_status_idx on public.orders (store_id, status, created_at desc);
create index orders_store_created_idx on public.orders (store_id, created_at desc);
create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_sale_idx on public.orders (sale_id) where sale_id is not null;
create trigger orders_touch before update on public.orders for each row execute function app.touch_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  variant_id uuid not null,
  product_id uuid not null,
  product_name text not null,
  variant_label text not null,
  unit_price numeric(14,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  unique (order_id, variant_id),
  foreign key (store_id, order_id) references public.orders (store_id, id) on delete cascade,
  foreign key (store_id, variant_id) references public.product_variants (store_id, id) on delete restrict
);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  store_id uuid not null,
  order_id uuid not null,
  status public.order_status not null,
  note text not null default '',
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (store_id, order_id) references public.orders (store_id, id) on delete cascade
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);
create trigger order_status_history_append_only before update or delete on public.order_status_history for each row execute function app.block_mutation();

-- Llaves foráneas pendientes de migraciones anteriores
alter table public.stock_reservations
  add constraint stock_reservations_order_fk foreign key (store_id, order_id) references public.orders (store_id, id) on delete cascade;
alter table public.sales
  add constraint sales_order_fk foreign key (store_id, order_id) references public.orders (store_id, id) on delete restrict;
create unique index sales_order_uq on public.sales (order_id) where order_id is not null;

-- Transiciones permitidas (igual que ORDER_TRANSITIONS del prototipo)
create or replace function app.order_transition_allowed(p_from public.order_status, p_to public.order_status) returns boolean
language sql immutable as $$
  select (p_from, p_to) in (
    ('pending', 'confirmed'), ('pending', 'cancelled'),
    ('confirmed', 'preparing'), ('confirmed', 'cancelled'),
    ('preparing', 'ready'), ('preparing', 'cancelled'),
    ('ready', 'shipped'), ('ready', 'delivered'), ('ready', 'cancelled'),
    ('shipped', 'delivered')
  );
$$;

-- ---------------------------------------------------------------------
-- RPC pública: crear un pedido desde la tienda virtual (no requiere sesión)
-- p_customer: {name, email, phone, city}; p_lines: [{variant_id, quantity}]
-- Precios y disponibilidad se calculan en el servidor; nunca se confía en el carrito.
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_store_slug text, p_customer jsonb, p_lines jsonb, p_delivery_method public.delivery_method,
  p_address text, p_payment_method public.payment_method, p_notes text default ''
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare st public.stores; cfg public.store_settings; v_customer uuid; v_order uuid := gen_random_uuid(); v_number text;
        l record; v_subtotal numeric := 0; v_shipping numeric; v_email text;
begin
  select * into st from public.stores where slug = lower(p_store_slug);
  if not found or st.status = 'suspended' then perform app.fail('Esta tienda no está recibiendo pedidos.'); end if;
  select * into cfg from public.store_settings where store_id = st.id;

  v_email := lower(btrim(coalesce(p_customer->>'email', '')));
  if coalesce(btrim(p_customer->>'name'), '') = '' or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform app.fail('Escribe tu nombre y un correo válido.');
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then perform app.fail('Tu carrito está vacío.'); end if;
  if jsonb_array_length(p_lines) > 50 then perform app.fail('El pedido tiene demasiadas líneas.'); end if;
  if p_delivery_method = 'delivery' and coalesce(btrim(p_address), '') = '' then perform app.fail('Escribe la dirección de entrega.'); end if;

  v_number := app.next_number(st.id, 'order', 'P');

  -- Cliente: se enlaza por correo dentro de la tienda. Un pedido anónimo no modifica datos existentes.
  select id into v_customer from public.customers where store_id = st.id and lower(email) = v_email;
  if v_customer is null then
    insert into public.customers (store_id, name, email, phone, city)
    values (st.id, btrim(p_customer->>'name'), v_email, coalesce(p_customer->>'phone', ''), coalesce(p_customer->>'city', ''))
    returning id into v_customer;
  end if;

  v_shipping := case when p_delivery_method = 'delivery' then cfg.shipping_fee else 0 end;
  insert into public.orders (id, store_id, number, customer_id, delivery_method, address, payment_method, notes, subtotal, shipping, total)
  values (v_order, st.id, v_number, v_customer, p_delivery_method, coalesce(p_address, ''), p_payment_method, coalesce(p_notes, ''), 0, v_shipping, v_shipping);

  for l in
    select (x->>'variant_id')::uuid as variant_id, sum((x->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_lines) x group by 1 order by 1
  loop
    if l.quantity is null or l.quantity <= 0 or l.quantity > 20 then perform app.fail('Cantidad no válida.'); end if;
    if not exists (
      select 1 from public.product_variants v join public.products p on p.id = v.product_id
      where v.id = l.variant_id and v.store_id = st.id and v.is_active and p.status = 'active'
    ) then perform app.fail('Uno de los productos ya no está disponible.'); end if;
    if app.lock_available(st.id, l.variant_id) < l.quantity then
      perform app.fail('Solo quedan ' || greatest(app.lock_available(st.id, l.variant_id), 0) || ' u. de ' ||
        (select p.name || ' (' || v.size || ' / ' || v.color || ')' from public.product_variants v join public.products p on p.id = v.product_id where v.id = l.variant_id) || '.');
    end if;
    insert into public.order_items (store_id, order_id, variant_id, product_id, product_name, variant_label, unit_price, quantity)
    select st.id, v_order, v.id, p.id, p.name, v.size || ' / ' || v.color, p.price, l.quantity
    from public.product_variants v join public.products p on p.id = v.product_id where v.id = l.variant_id;
    insert into public.stock_reservations (store_id, variant_id, order_id, quantity, expires_at)
    values (st.id, l.variant_id, v_order, l.quantity, now() + make_interval(mins => cfg.reservation_minutes));
  end loop;

  select sum(unit_price * quantity) into v_subtotal from public.order_items where order_id = v_order;
  update public.orders set subtotal = v_subtotal, total = v_subtotal + v_shipping where id = v_order;
  insert into public.order_status_history (store_id, order_id, status, note) values (st.id, v_order, 'pending', 'Pedido recibido desde la tienda virtual');
  perform app.audit(st.id, 'order.placed', 'order', v_order, 'Pedido ' || v_number || ' recibido');
  return jsonb_build_object('order_id', v_order, 'number', v_number, 'total', v_subtotal + v_shipping);
end $$;

-- ---------------------------------------------------------------------
-- RPC del panel: cambiar el estado de un pedido
-- ---------------------------------------------------------------------
create or replace function public.transition_order(p_order uuid, p_to public.order_status, p_note text default '') returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders; it record; v_sale uuid;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then perform app.fail('El pedido no existe.'); end if;
  perform app.require(o.store_id, case when p_to = 'cancelled' then 'orders.cancel' else 'orders.manage' end);
  if not app.order_transition_allowed(o.status, p_to) then
    perform app.fail('No se puede pasar de "' || o.status::text || '" a "' || p_to::text || '".');
  end if;

  if p_to = 'confirmed' then
    -- Confirmar compromete el stock: se verifica contra las demás reservas y la reserva queda firme.
    for it in select variant_id, quantity, product_name, variant_label from public.order_items where order_id = p_order order by variant_id loop
      if app.lock_available(o.store_id, it.variant_id, p_order) < it.quantity then
        perform app.fail('No hay existencias suficientes de ' || it.product_name || ' (' || it.variant_label || ') para confirmar.');
      end if;
    end loop;
    update public.stock_reservations set status = 'released', closed_at = now() where order_id = p_order and status = 'active';
    insert into public.stock_reservations (store_id, variant_id, order_id, quantity, expires_at)
    select o.store_id, variant_id, p_order, quantity, null from public.order_items where order_id = p_order;
  elsif p_to = 'cancelled' then
    update public.stock_reservations set status = 'released', closed_at = now() where order_id = p_order and status = 'active';
  elsif p_to = 'delivered' then
    -- Política del prototipo: la venta y el movimiento definitivo se registran al entregar.
    update public.stock_reservations set status = 'converted', closed_at = now() where order_id = p_order and status = 'active';
    v_sale := app.insert_sale(o.store_id, 'online',
      (select jsonb_agg(jsonb_build_object('variant_id', variant_id, 'quantity', quantity, 'unit_price', unit_price)) from public.order_items where order_id = p_order),
      o.customer_id, o.payment_method, 0, null, o.id, 'order', o.number);
  end if;

  update public.orders set status = p_to, sale_id = coalesce(v_sale, sale_id) where id = p_order;
  insert into public.order_status_history (store_id, order_id, status, note, user_id) values (o.store_id, p_order, p_to, coalesce(p_note, ''), auth.uid());
  perform app.audit(o.store_id, 'order.' || p_to::text, 'order', p_order, 'Pedido ' || o.number || ': ' || p_to::text, coalesce(p_note, ''));
end $$;

-- ---------------------------------------------------------------------
-- RPC pública: consultar el estado de un pedido (número + correo)
-- ---------------------------------------------------------------------
create or replace function public.track_order(p_store_slug text, p_number text, p_email text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'number', o.number, 'status', o.status, 'created_at', o.created_at, 'total', o.total,
    'delivery_method', o.delivery_method,
    'items', (select jsonb_agg(jsonb_build_object('product_name', i.product_name, 'variant_label', i.variant_label, 'quantity', i.quantity, 'unit_price', i.unit_price))
                from public.order_items i where i.order_id = o.id),
    'history', (select jsonb_agg(jsonb_build_object('status', h.status, 'date', h.created_at) order by h.created_at)
                from public.order_status_history h where h.order_id = o.id)
  )
  from public.orders o
  join public.stores s on s.id = o.store_id
  join public.customers c on c.id = o.customer_id
  where s.slug = lower(p_store_slug) and o.number = upper(p_number) and lower(c.email) = lower(btrim(p_email));
$$;
