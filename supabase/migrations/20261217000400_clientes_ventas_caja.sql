-- =====================================================================
-- 0400 · Clientes, ventas (POS), devoluciones y caja
-- Una venta confirmada descuenta stock en la misma transacción, con bloqueo
-- de las variantes: dos ventas simultáneas no pueden vender la misma unidad.
-- =====================================================================

create type public.payment_method as enum ('cash', 'card', 'transfer', 'nequi');
create type public.sale_status as enum ('completed', 'voided', 'partially_returned', 'returned');
create type public.sale_channel as enum ('pos', 'online');
create type public.return_condition as enum ('resellable', 'damaged');
create type public.cash_movement_type as enum ('opening', 'sale', 'income', 'expense', 'refund');

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  user_id uuid references auth.users (id) on delete set null, -- cuenta de comprador (futuro)
  name text not null check (length(btrim(name)) between 1 and 160),
  email text not null default '',
  phone text not null default '',
  city text not null default '',
  document text not null default '',
  tags text[] not null default '{}',
  preferred_size text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id)
);
-- Un correo identifica a un cliente dentro de una tienda (no entre tiendas).
create unique index customers_store_email_uq on public.customers (store_id, lower(email)) where email <> '';
create index customers_store_name_idx on public.customers (store_id, name);
create index customers_store_phone_idx on public.customers (store_id, phone) where phone <> '';
create index customers_user_idx on public.customers (user_id) where user_id is not null;
create trigger customers_touch before update on public.customers for each row execute function app.touch_updated_at();

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  customer_id uuid not null,
  label text not null default 'Principal',
  address text not null,
  city text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (store_id, customer_id) references public.customers (store_id, id) on delete cascade
);
create index customer_addresses_customer_idx on public.customer_addresses (customer_id);
create unique index customer_addresses_one_default on public.customer_addresses (customer_id) where is_default;

-- ---------------------------------------------------------------------
-- Caja
-- ---------------------------------------------------------------------
create table public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (store_id, id),
  unique (store_id, name)
);

create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  register_id uuid not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_by uuid references auth.users (id) on delete set null,
  opened_at timestamptz not null default now(),
  opening_amount numeric(14,2) not null check (opening_amount >= 0),
  closed_by uuid references auth.users (id) on delete set null,
  closed_at timestamptz,
  expected_cash numeric(14,2),
  counted_cash numeric(14,2) check (counted_cash >= 0),
  difference numeric(14,2),
  unique (store_id, id),
  foreign key (store_id, register_id) references public.cash_registers (store_id, id) on delete restrict,
  check ((status = 'open') = (closed_at is null))
);
-- Una sola sesión abierta por caja.
create unique index cash_sessions_one_open on public.cash_sessions (register_id) where status = 'open';
create index cash_sessions_store_opened_idx on public.cash_sessions (store_id, opened_at desc);

create table public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  session_id uuid not null,
  type public.cash_movement_type not null,
  payment_method public.payment_method not null default 'cash',
  amount numeric(14,2) not null check (amount > 0 or (type = 'opening' and amount >= 0)),
  concept text not null,
  user_id uuid references auth.users (id) on delete set null,
  sale_id uuid,
  return_id uuid,
  created_at timestamptz not null default now(),
  foreign key (store_id, session_id) references public.cash_sessions (store_id, id) on delete restrict
);
create index cash_movements_session_idx on public.cash_movements (session_id, created_at);
create trigger cash_movements_append_only before update or delete on public.cash_movements for each row execute function app.block_mutation();

-- ---------------------------------------------------------------------
-- Ventas
-- ---------------------------------------------------------------------
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  number text not null,
  channel public.sale_channel not null default 'pos',
  customer_id uuid,
  seller_id uuid references auth.users (id) on delete set null,
  order_id uuid, -- FK a orders en la migración de pedidos
  cash_session_id uuid,
  payment_method public.payment_method not null,
  subtotal numeric(14,2) not null check (subtotal >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  total numeric(14,2) not null check (total >= 0),
  discount_percent numeric(5,2) not null default 0 check (discount_percent between 0 and 100),
  discount_authorized_by uuid references auth.users (id) on delete set null,
  status public.sale_status not null default 'completed',
  void_reason text,
  voided_by uuid references auth.users (id) on delete set null,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_id, id),
  unique (store_id, number),
  check (total = subtotal - discount),
  foreign key (store_id, customer_id) references public.customers (store_id, id) on delete restrict,
  foreign key (store_id, cash_session_id) references public.cash_sessions (store_id, id) on delete restrict
);
-- Historial, reportes por periodo y dashboard.
create index sales_store_created_idx on public.sales (store_id, created_at desc) include (total, status, payment_method);
create index sales_store_seller_idx on public.sales (store_id, seller_id, created_at desc);
create index sales_customer_idx on public.sales (customer_id, created_at desc) where customer_id is not null;
create index sales_cash_session_idx on public.sales (cash_session_id) where cash_session_id is not null;

-- Líneas con snapshot de nombre, precio y costo al momento de la venta.
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  sale_id uuid not null,
  variant_id uuid not null,
  product_id uuid not null,
  product_name text not null,
  variant_label text not null,
  sku text not null,
  unit_price numeric(14,2) not null check (unit_price >= 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  quantity integer not null check (quantity > 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  unique (store_id, id),
  unique (sale_id, variant_id),
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict,
  foreign key (store_id, variant_id) references public.product_variants (store_id, id) on delete restrict
);
create index sale_items_variant_idx on public.sale_items (variant_id);
create index sale_items_product_idx on public.sale_items (store_id, product_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  sale_id uuid not null,
  method public.payment_method not null,
  amount numeric(14,2) not null check (amount >= 0),
  received_amount numeric(14,2),
  created_at timestamptz not null default now(),
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict
);
create index payments_sale_idx on public.payments (sale_id);

create table public.returns (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  number text not null,
  sale_id uuid not null,
  user_id uuid references auth.users (id) on delete set null,
  reason text not null check (length(btrim(reason)) > 0),
  amount numeric(14,2) not null check (amount >= 0),
  refund_method public.payment_method not null,
  created_at timestamptz not null default now(),
  unique (store_id, id),
  unique (store_id, number),
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict
);
create index returns_store_created_idx on public.returns (store_id, created_at desc);
create index returns_sale_idx on public.returns (sale_id);

create table public.return_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  return_id uuid not null,
  sale_item_id uuid not null,
  variant_id uuid not null,
  product_name text not null,
  variant_label text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  condition public.return_condition not null,
  foreign key (store_id, return_id) references public.returns (store_id, id) on delete restrict,
  foreign key (store_id, sale_item_id) references public.sale_items (store_id, id) on delete restrict
);
create index return_items_return_idx on public.return_items (return_id);
create index return_items_sale_item_idx on public.return_items (sale_item_id);

-- Las ventas, líneas, pagos y devoluciones no se borran (las anulaciones cambian el estado).
create trigger sale_items_append_only before update or delete on public.sale_items for each row execute function app.block_mutation();
create trigger payments_append_only before update or delete on public.payments for each row execute function app.block_mutation();
create trigger returns_append_only before update or delete on public.returns for each row execute function app.block_mutation();
create trigger return_items_append_only before update or delete on public.return_items for each row execute function app.block_mutation();
create or replace function app.block_sale_delete() returns trigger
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = 'Las ventas no se borran: se anulan.';
end $$;
create trigger sales_no_delete before delete on public.sales for each row execute function app.block_sale_delete();

-- ---------------------------------------------------------------------
-- Funciones internas
-- ---------------------------------------------------------------------
create or replace function app.round_cop(p numeric) returns numeric
language sql immutable as $$ select round(p / 100) * 100 $$;

create or replace function app.open_session(p_store uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select id from public.cash_sessions where store_id = p_store and status = 'open' order by opened_at limit 1;
$$;

-- Inserta la venta, sus líneas, el pago, los movimientos de inventario y el movimiento de caja.
-- p_lines: [{variant_id, quantity, unit_price?}] — unit_price solo lo usan los pedidos (precio pactado).
-- Supone que el llamador ya validó permisos y bloqueó/verificó disponibilidad.
create or replace function app.insert_sale(
  p_store uuid, p_channel public.sale_channel, p_lines jsonb, p_customer uuid, p_payment public.payment_method,
  p_discount_percent numeric, p_cash_received numeric, p_order uuid, p_reference_kind text, p_reference_label text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_sale uuid := gen_random_uuid(); v_number text; v_session uuid; v_subtotal numeric := 0; v_discount numeric := 0; v_lines jsonb; l record;
begin
  v_number := app.next_number(p_store, 'sale', 'V');
  v_session := app.open_session(p_store);

  -- Líneas resueltas con precio y costo actuales (snapshot)
  select coalesce(jsonb_agg(jsonb_build_object(
           'variant_id', v.id, 'product_id', p.id, 'product_name', p.name, 'variant_label', v.size || ' / ' || v.color,
           'sku', v.sku, 'unit_price', coalesce((x->>'unit_price')::numeric, p.price), 'unit_cost', p.cost,
           'quantity', (x->>'quantity')::integer,
           'discount', app.round_cop(coalesce((x->>'unit_price')::numeric, p.price) * (x->>'quantity')::integer * p_discount_percent / 100))
           order by v.id), '[]'::jsonb)
    into v_lines
  from jsonb_array_elements(p_lines) x
  join public.product_variants v on v.id = (x->>'variant_id')::uuid and v.store_id = p_store
  join public.products p on p.id = v.product_id;
  if jsonb_array_length(v_lines) <> jsonb_array_length(p_lines) then perform app.fail('Una de las variantes ya no existe.'); end if;

  select coalesce(sum(unit_price * quantity), 0), coalesce(sum(discount), 0) into v_subtotal, v_discount
    from jsonb_to_recordset(v_lines) as t(unit_price numeric, quantity integer, discount numeric);
  if p_payment = 'cash' and p_cash_received is not null and p_cash_received < v_subtotal - v_discount then
    perform app.fail('El efectivo recibido es menor que el total.');
  end if;

  insert into public.sales (id, store_id, number, channel, customer_id, seller_id, order_id, cash_session_id, payment_method,
                            subtotal, discount, total, discount_percent, discount_authorized_by)
  values (v_sale, p_store, v_number, p_channel, p_customer, auth.uid(), p_order, v_session, p_payment,
          v_subtotal, v_discount, v_subtotal - v_discount, p_discount_percent, case when p_discount_percent > 0 then auth.uid() end);

  insert into public.sale_items (store_id, sale_id, variant_id, product_id, product_name, variant_label, sku, unit_price, unit_cost, quantity, discount)
  select p_store, v_sale, t.variant_id, t.product_id, t.product_name, t.variant_label, t.sku, t.unit_price, t.unit_cost, t.quantity, t.discount
  from jsonb_to_recordset(v_lines) as t(variant_id uuid, product_id uuid, product_name text, variant_label text, sku text, unit_price numeric, unit_cost numeric, quantity integer, discount numeric);

  insert into public.payments (store_id, sale_id, method, amount, received_amount)
  values (p_store, v_sale, p_payment, v_subtotal - v_discount, p_cash_received);

  for l in select * from jsonb_to_recordset(v_lines) as t(variant_id uuid, quantity integer) loop
    insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, reference_kind, reference_id, reference_label)
    values (p_store, l.variant_id, 'sale', -l.quantity,
            case when p_channel = 'pos' then 'Venta en punto de venta' else 'Venta de pedido en línea' end,
            p_reference_kind, coalesce(p_order, v_sale), coalesce(p_reference_label, v_number));
  end loop;

  if v_session is not null and v_subtotal - v_discount > 0 then
    insert into public.cash_movements (store_id, session_id, type, payment_method, amount, concept, user_id, sale_id)
    values (p_store, v_session, 'sale', p_payment, v_subtotal - v_discount, 'Venta ' || v_number, auth.uid(), v_sale);
  end if;

  perform app.audit(p_store, 'sale.created', 'sale', v_sale, 'Venta ' || v_number || ' registrada', '',
    jsonb_build_object('total', v_subtotal - v_discount, 'discount_percent', p_discount_percent));
  return v_sale;
end $$;

-- ---------------------------------------------------------------------
-- RPC de ventas
-- ---------------------------------------------------------------------

-- p_lines: [{variant_id, quantity}]
create or replace function public.create_sale(
  p_store uuid, p_lines jsonb, p_payment_method public.payment_method,
  p_customer uuid default null, p_discount_percent numeric default 0, p_cash_received numeric default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.store_settings; v_limit numeric; l record;
begin
  perform app.require(p_store, 'sales.create');
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then perform app.fail('El carrito está vacío.'); end if;
  select * into s from public.store_settings where store_id = p_store;
  v_limit := case when app.has_permission(p_store, 'discount.extended') then s.max_discount else s.seller_discount_limit end;
  if p_discount_percent < 0 or p_discount_percent > v_limit then
    perform app.fail('El descuento máximo permitido para tu rol es ' || v_limit || ' %.');
  end if;

  -- Bloqueo en orden estable + verificación de disponibilidad (stock − reservas)
  for l in
    select (x->>'variant_id')::uuid as variant_id, sum((x->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_lines) x group by 1 order by 1
  loop
    if l.quantity is null or l.quantity <= 0 then perform app.fail('Las cantidades deben ser mayores que cero.'); end if;
    if not exists (
      select 1 from public.product_variants v join public.products p on p.id = v.product_id
      where v.id = l.variant_id and v.store_id = p_store and v.is_active and p.status = 'active'
    ) then perform app.fail('Uno de los productos no está disponible para la venta.'); end if;
    if app.lock_available(p_store, l.variant_id) < l.quantity then
      perform app.fail('Sin existencias suficientes de ' ||
        (select p.name || ' (' || v.size || ' / ' || v.color || ')' from public.product_variants v join public.products p on p.id = v.product_id where v.id = l.variant_id) || '.');
    end if;
  end loop;

  return app.insert_sale(p_store, 'pos',
    (select jsonb_agg(jsonb_build_object('variant_id', variant_id, 'quantity', quantity))
       from (select (x->>'variant_id')::uuid as variant_id, sum((x->>'quantity')::integer) as quantity
               from jsonb_array_elements(p_lines) x group by 1) g),
    p_customer, p_payment_method, p_discount_percent, p_cash_received, null, 'sale', null);
exception when foreign_key_violation then perform app.fail('El cliente no existe en esta tienda.');
end $$;

create or replace function public.void_sale(p_sale uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.sales; it record; v_session uuid;
begin
  select * into s from public.sales where id = p_sale for update;
  if not found then perform app.fail('La venta no existe.'); end if;
  perform app.require(s.store_id, 'sales.void');
  if coalesce(btrim(p_reason), '') = '' then perform app.fail('Indica el motivo de la anulación.'); end if;
  if s.status <> 'completed' then perform app.fail('Solo se pueden anular ventas completadas sin devoluciones.'); end if;
  for it in select * from public.sale_items where sale_id = p_sale order by variant_id loop
    insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, note, reference_kind, reference_id, reference_label)
    values (s.store_id, it.variant_id, 'return', it.quantity, 'Anulación de venta', p_reason, 'sale', s.id, s.number);
  end loop;
  update public.sales set status = 'voided', void_reason = p_reason, voided_by = auth.uid(), voided_at = now() where id = p_sale;
  v_session := app.open_session(s.store_id);
  if v_session is not null and s.total > 0 then
    insert into public.cash_movements (store_id, session_id, type, payment_method, amount, concept, user_id, sale_id)
    values (s.store_id, v_session, 'refund', s.payment_method, s.total, 'Anulación ' || s.number, auth.uid(), s.id);
  end if;
  perform app.audit(s.store_id, 'sale.voided', 'sale', s.id, 'Venta ' || s.number || ' anulada', p_reason);
end $$;

-- p_items: [{variant_id, quantity, condition}]
create or replace function public.create_return(
  p_sale uuid, p_items jsonb, p_reason text, p_refund_method public.payment_method
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.sales; v_ret uuid := gen_random_uuid(); v_number text; l record; si public.sale_items;
        v_already integer; v_unit numeric; v_amount numeric := 0; v_session uuid; v_sold integer; v_returned integer;
begin
  select * into s from public.sales where id = p_sale for update;
  if not found then perform app.fail('La venta no existe.'); end if;
  perform app.require(s.store_id, 'sales.return');
  if s.status in ('voided', 'returned') then perform app.fail('Esta venta ya no admite devoluciones.'); end if;
  if coalesce(btrim(p_reason), '') = '' then perform app.fail('Indica el motivo de la devolución.'); end if;

  -- Primera pasada: validar cantidades y calcular el monto a reembolsar
  for l in
    select (x->>'variant_id')::uuid as variant_id, (x->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) x where (x->>'quantity')::integer > 0
  loop
    select * into si from public.sale_items where sale_id = s.id and variant_id = l.variant_id;
    if not found then perform app.fail('La prenda no pertenece a la venta.'); end if;
    select coalesce(sum(quantity), 0) into v_already from public.return_items where sale_item_id = si.id;
    if l.quantity > si.quantity - v_already then
      perform app.fail('Solo puedes devolver ' || (si.quantity - v_already) || ' u. de ' || si.product_name || '.');
    end if;
    v_amount := v_amount + (si.unit_price - round(si.discount / si.quantity)) * l.quantity;
  end loop;
  if not found then perform app.fail('Selecciona al menos una prenda para devolver.'); end if;

  v_number := app.next_number(s.store_id, 'return', 'D');
  insert into public.returns (id, store_id, number, sale_id, user_id, reason, amount, refund_method)
  values (v_ret, s.store_id, v_number, s.id, auth.uid(), p_reason, v_amount, p_refund_method);

  -- Segunda pasada: líneas y movimientos de inventario
  for l in
    select (x->>'variant_id')::uuid as variant_id, (x->>'quantity')::integer as quantity,
           coalesce((x->>'condition')::public.return_condition, 'resellable') as condition
    from jsonb_array_elements(p_items) x where (x->>'quantity')::integer > 0 order by 1
  loop
    select * into si from public.sale_items where sale_id = s.id and variant_id = l.variant_id;
    v_unit := si.unit_price - round(si.discount / si.quantity);
    insert into public.return_items (store_id, return_id, sale_item_id, variant_id, product_name, variant_label, quantity, unit_price, condition)
    values (s.store_id, v_ret, si.id, si.variant_id, si.product_name, si.variant_label, l.quantity, v_unit, l.condition);
    insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, note, reference_kind, reference_id, reference_label)
    values (s.store_id, si.variant_id, 'return', l.quantity, 'Devolución de cliente', p_reason, 'return', v_ret, v_number);
    if l.condition = 'damaged' then
      insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, note, reference_kind, reference_id, reference_label)
      values (s.store_id, si.variant_id, 'damage', -l.quantity, 'Prenda devuelta en mal estado', 'Se retira del inventario vendible', 'return', v_ret, v_number);
    end if;
  end loop;

  select sum(quantity) into v_sold from public.sale_items where sale_id = s.id;
  select coalesce(sum(ri.quantity), 0) into v_returned from public.return_items ri join public.sale_items si2 on si2.id = ri.sale_item_id where si2.sale_id = s.id;
  update public.sales set status = case when v_returned >= v_sold then 'returned'::public.sale_status else 'partially_returned'::public.sale_status end where id = s.id;

  v_session := app.open_session(s.store_id);
  if v_session is not null and v_amount > 0 then
    insert into public.cash_movements (store_id, session_id, type, payment_method, amount, concept, user_id, return_id)
    values (s.store_id, v_session, 'refund', p_refund_method, v_amount, 'Devolución ' || v_number, auth.uid(), v_ret);
  end if;
  perform app.audit(s.store_id, 'sale.returned', 'return', v_ret, 'Devolución ' || v_number || ' de la venta ' || s.number, p_reason,
    jsonb_build_object('amount', v_amount));
  return v_ret;
end $$;

-- ---------------------------------------------------------------------
-- RPC de caja
-- ---------------------------------------------------------------------
create or replace function public.open_cash_session(p_store uuid, p_amount numeric, p_register uuid default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_register uuid; v_session uuid;
begin
  perform app.require(p_store, 'cash.operate');
  if p_amount is null or p_amount < 0 then perform app.fail('La base no puede ser negativa.'); end if;
  v_register := coalesce(p_register, (select id from public.cash_registers where store_id = p_store and is_active order by created_at limit 1));
  if v_register is null then perform app.fail('La tienda no tiene cajas configuradas.'); end if;
  insert into public.cash_sessions (store_id, register_id, opened_by, opening_amount)
  values (p_store, v_register, auth.uid(), p_amount) returning id into v_session;
  insert into public.cash_movements (store_id, session_id, type, amount, concept, user_id)
  values (p_store, v_session, 'opening', p_amount, 'Base de apertura', auth.uid());
  perform app.audit(p_store, 'cash.opened', 'cash_session', v_session, 'Caja abierta', '', jsonb_build_object('amount', p_amount));
  return v_session;
exception
  when unique_violation then perform app.fail('Ya hay una caja abierta.');
  when foreign_key_violation then perform app.fail('La caja no existe en esta tienda.');
end $$;

create or replace function public.add_cash_movement(p_store uuid, p_type public.cash_movement_type, p_amount numeric, p_concept text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_session uuid;
begin
  perform app.require(p_store, 'cash.operate');
  if p_type not in ('income', 'expense') then perform app.fail('Tipo de movimiento de caja no permitido.'); end if;
  if p_amount is null or p_amount <= 0 then perform app.fail('El valor debe ser mayor que cero.'); end if;
  if coalesce(btrim(p_concept), '') = '' then perform app.fail('Indica el concepto.'); end if;
  v_session := app.open_session(p_store);
  if v_session is null then perform app.fail('Abre la caja antes de registrar movimientos.'); end if;
  insert into public.cash_movements (store_id, session_id, type, amount, concept, user_id)
  values (p_store, v_session, p_type, p_amount, p_concept, auth.uid());
  perform app.audit(p_store, 'cash.' || p_type::text, 'cash_session', v_session, p_concept, '', jsonb_build_object('amount', p_amount));
end $$;

create or replace function public.close_cash_session(p_store uuid, p_counted numeric) returns numeric
language plpgsql security definer set search_path = public, pg_temp as $$
declare cs public.cash_sessions; v_expected numeric;
begin
  perform app.require(p_store, 'cash.operate');
  select * into cs from public.cash_sessions where store_id = p_store and status = 'open' order by opened_at limit 1 for update;
  if not found then perform app.fail('No hay una caja abierta.'); end if;
  if cs.opened_by is distinct from auth.uid() and not app.has_permission(p_store, 'cash.manage') then
    perform app.fail('Solo quien abrió la caja o un administrador puede cerrarla.');
  end if;
  if p_counted is null or p_counted < 0 then perform app.fail('El efectivo contado no puede ser negativo.'); end if;
  select coalesce(sum(case when type in ('opening', 'sale', 'income') then amount else -amount end), 0)
    into v_expected from public.cash_movements where session_id = cs.id and payment_method = 'cash';
  update public.cash_sessions
     set status = 'closed', closed_at = now(), closed_by = auth.uid(),
         expected_cash = v_expected, counted_cash = p_counted, difference = p_counted - v_expected
   where id = cs.id;
  perform app.audit(p_store, 'cash.closed', 'cash_session', cs.id, 'Caja cerrada', '',
    jsonb_build_object('expected', v_expected, 'counted', p_counted, 'difference', p_counted - v_expected));
  return p_counted - v_expected;
end $$;
