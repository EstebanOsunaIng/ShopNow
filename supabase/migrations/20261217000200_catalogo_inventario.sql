-- =====================================================================
-- 0200 · Catálogo e inventario
-- Regla central: el stock vive en la variante y SOLO cambia insertando un
-- movimiento de inventario. El disparador de inventory_movements actualiza
-- product_variants.stock bajo bloqueo de fila e impide saldos negativos.
-- =====================================================================

create type public.product_status as enum ('active', 'inactive');
create type public.movement_type as enum ('entry', 'exit', 'adjustment', 'sale', 'return', 'purchase', 'damage');
create type public.reservation_status as enum ('active', 'converted', 'released', 'expired');

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, slug),
  unique (store_id, id)
);
create trigger categories_touch before update on public.categories for each row execute function app.touch_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  category_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 160),
  description text not null default '',
  sku text not null check (length(btrim(sku)) between 1 and 60),
  price numeric(14,2) not null check (price >= 0),
  cost numeric(14,2) not null default 0 check (cost >= 0),
  status public.product_status not null default 'active',
  featured boolean not null default false,
  glyph text not null default 'shirt',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id),
  foreign key (store_id, category_id) references public.categories (store_id, id) on delete restrict
);
create unique index products_store_sku_uq on public.products (store_id, lower(sku));
-- Listado del panel y del catálogo público: por tienda, filtrando estado y categoría.
create index products_store_status_idx on public.products (store_id, status, created_at desc);
create index products_store_category_idx on public.products (store_id, category_id) where status = 'active';
create index products_store_featured_idx on public.products (store_id) where featured and status = 'active';
create trigger products_touch before update on public.products for each row execute function app.touch_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid not null,
  storage_path text not null,
  alt text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (store_id, product_id) references public.products (store_id, id) on delete cascade,
  -- La ruta en Storage debe empezar por el id de la tienda.
  check (storage_path like store_id::text || '/%')
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid not null,
  size text not null check (length(btrim(size)) between 1 and 20),
  color text not null check (length(btrim(color)) between 1 and 40),
  color_hex text not null default '#000000' check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  sku text not null check (length(btrim(sku)) between 1 and 60),
  barcode text,
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id),
  unique (product_id, size, color),
  foreign key (store_id, product_id) references public.products (store_id, id) on delete restrict
);
create unique index product_variants_store_sku_uq on public.product_variants (store_id, lower(sku));
-- Escaneo en el POS por código de barras.
create unique index product_variants_store_barcode_uq on public.product_variants (store_id, barcode) where barcode is not null and barcode <> '';
create index product_variants_product_idx on public.product_variants (product_id);
-- Alertas de stock bajo.
create index product_variants_low_stock_idx on public.product_variants (store_id) where is_active and stock <= min_stock;
create trigger product_variants_touch before update on public.product_variants for each row execute function app.touch_updated_at();

-- Movimientos: libro mayor del inventario (solo inserción).
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  variant_id uuid not null,
  type public.movement_type not null,
  quantity integer not null check (quantity <> 0),
  balance_after integer not null default 0,
  reason text not null check (length(btrim(reason)) > 0),
  note text not null default '',
  user_id uuid references auth.users (id) on delete set null,
  reference_kind text not null default 'manual' check (reference_kind in ('manual', 'sale', 'purchase', 'order', 'return', 'initial')),
  reference_id uuid,
  reference_label text not null default '',
  created_at timestamptz not null default now(),
  foreign key (store_id, variant_id) references public.product_variants (store_id, id) on delete restrict,
  -- Coherencia de signo por tipo
  check (
    (type in ('entry', 'purchase', 'return') and quantity > 0)
    or (type in ('exit', 'sale', 'damage') and quantity < 0)
    or type = 'adjustment'
  )
);
create index inventory_movements_store_created_idx on public.inventory_movements (store_id, created_at desc);
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inventory_movements_reference_idx on public.inventory_movements (store_id, reference_kind, reference_id);

create or replace function app.apply_inventory_movement() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_stock integer;
begin
  update public.product_variants
     set stock = stock + new.quantity
   where id = new.variant_id and store_id = new.store_id
  returning stock into v_stock;
  if v_stock is null then
    raise exception using errcode = 'P0001', message = 'La variante no existe en esta tienda.';
  end if;
  new.balance_after := v_stock;
  if new.user_id is null then new.user_id := auth.uid(); end if;
  return new;
exception when check_violation then
  raise exception using errcode = 'P0001', message = 'No hay existencias suficientes para este movimiento.';
end $$;
create trigger inventory_movements_apply before insert on public.inventory_movements
  for each row execute function app.apply_inventory_movement();
create trigger inventory_movements_append_only before update or delete on public.inventory_movements
  for each row execute function app.block_mutation();

-- Reservas de inventario para pedidos en línea.
-- expires_at nulo = reserva firme (pedido confirmado).
create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  variant_id uuid not null,
  order_id uuid not null,
  quantity integer not null check (quantity > 0),
  status public.reservation_status not null default 'active',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  foreign key (store_id, variant_id) references public.product_variants (store_id, id) on delete restrict
  -- FK a orders se agrega en la migración de pedidos.
);
-- Disponible = stock − reservas activas. Índice parcial: solo las activas.
create index stock_reservations_active_idx on public.stock_reservations (variant_id) include (quantity, expires_at) where status = 'active';
create index stock_reservations_order_idx on public.stock_reservations (order_id);
create index stock_reservations_expiry_idx on public.stock_reservations (expires_at) where status = 'active' and expires_at is not null;

create or replace function app.reserved_quantity(p_variant uuid, p_exclude_order uuid default null) returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(quantity), 0)::integer
  from public.stock_reservations
  where variant_id = p_variant and status = 'active'
    and (expires_at is null or expires_at > now())
    and (p_exclude_order is null or order_id <> p_exclude_order);
$$;

-- Bloquea las variantes en orden de id (evita interbloqueos) y devuelve el disponible.
create or replace function app.lock_available(p_store uuid, p_variant uuid, p_exclude_order uuid default null) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_stock integer;
begin
  select stock into v_stock from public.product_variants where id = p_variant and store_id = p_store for update;
  if v_stock is null then perform app.fail('Una de las variantes ya no existe.'); end if;
  return v_stock - app.reserved_quantity(p_variant, p_exclude_order);
end $$;

-- Libera reservas vencidas. Programar cada 5 min con pg_cron en Supabase.
create or replace function app.release_expired_reservations() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count integer;
begin
  update public.stock_reservations set status = 'expired', closed_at = now()
   where status = 'active' and expires_at is not null and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Auditoría de cambios de precio y costo.
create or replace function app.audit_price_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.price is distinct from old.price or new.cost is distinct from old.cost then
    perform app.audit(new.store_id, 'product.price_changed', 'product', new.id, 'Cambio de precio de ' || new.name, '',
      jsonb_build_object('price_from', old.price, 'price_to', new.price, 'cost_from', old.cost, 'cost_to', new.cost));
  end if;
  return new;
end $$;
create trigger products_audit_price after update of price, cost on public.products for each row execute function app.audit_price_change();

-- ---------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------

-- Guarda un producto con sus variantes en una sola transacción.
-- p_product: {name, description, category_id, sku, price, cost, status, featured, glyph}
-- p_variants: [{id?, size, color, color_hex, sku, barcode, min_stock, initial_stock?}]
create or replace function public.save_product(p_store uuid, p_product jsonb, p_variants jsonb, p_product_id uuid default null)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v jsonb; v_variant uuid; v_initial integer;
begin
  perform app.require(p_store, 'catalog.manage');
  if jsonb_typeof(p_variants) <> 'array' or jsonb_array_length(p_variants) = 0 then
    perform app.fail('Agrega al menos una variante.');
  end if;
  if p_product_id is null then
    insert into public.products (store_id, category_id, name, description, sku, price, cost, status, featured, glyph)
    values (p_store, (p_product->>'category_id')::uuid, p_product->>'name', coalesce(p_product->>'description', ''),
            p_product->>'sku', (p_product->>'price')::numeric, coalesce((p_product->>'cost')::numeric, 0),
            coalesce((p_product->>'status')::public.product_status, 'active'), coalesce((p_product->>'featured')::boolean, false),
            coalesce(p_product->>'glyph', 'shirt'))
    returning id into v_id;
    perform app.audit(p_store, 'product.created', 'product', v_id, 'Producto creado: ' || (p_product->>'name'));
  else
    update public.products set
      category_id = (p_product->>'category_id')::uuid, name = p_product->>'name',
      description = coalesce(p_product->>'description', ''), sku = p_product->>'sku',
      price = (p_product->>'price')::numeric, cost = coalesce((p_product->>'cost')::numeric, 0),
      status = coalesce((p_product->>'status')::public.product_status, status),
      featured = coalesce((p_product->>'featured')::boolean, featured), glyph = coalesce(p_product->>'glyph', glyph)
    where id = p_product_id and store_id = p_store
    returning id into v_id;
    if v_id is null then perform app.fail('El producto no existe.'); end if;
  end if;

  for v in select * from jsonb_array_elements(p_variants) loop
    if v ? 'id' and nullif(v->>'id', '') is not null then
      update public.product_variants set
        size = v->>'size', color = v->>'color', color_hex = coalesce(v->>'color_hex', color_hex),
        sku = v->>'sku', barcode = nullif(v->>'barcode', ''), min_stock = coalesce((v->>'min_stock')::integer, min_stock)
      where id = (v->>'id')::uuid and product_id = v_id and store_id = p_store
      returning id into v_variant;
      if v_variant is null then perform app.fail('Una de las variantes no pertenece al producto.'); end if;
    else
      insert into public.product_variants (store_id, product_id, size, color, color_hex, sku, barcode, min_stock)
      values (p_store, v_id, v->>'size', v->>'color', coalesce(v->>'color_hex', '#000000'), v->>'sku',
              nullif(v->>'barcode', ''), coalesce((v->>'min_stock')::integer, 0))
      returning id into v_variant;
      v_initial := coalesce((v->>'initial_stock')::integer, 0);
      if v_initial < 0 then perform app.fail('El stock inicial no puede ser negativo.'); end if;
      if v_initial > 0 then
        insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, reference_kind, reference_id, reference_label)
        values (p_store, v_variant, 'entry', v_initial, 'Stock inicial', 'initial', v_id, 'Creación de producto');
      end if;
    end if;
  end loop;
  return v_id;
exception
  when unique_violation then perform app.fail('Ya existe un producto o variante con ese SKU, código de barras o combinación talla/color.');
  when foreign_key_violation then perform app.fail('La categoría no existe en esta tienda.');
end $$;

-- Entradas, salidas, ajustes y daños manuales.
-- p_lines: [{variant_id, quantity}]. Las salidas no pueden tomar unidades reservadas.
create or replace function public.register_inventory_movement(
  p_store uuid, p_type public.movement_type, p_lines jsonb, p_reason text, p_note text default ''
) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare l record; v_qty integer; v_ref uuid := gen_random_uuid(); v_count integer := 0; v_units integer := 0;
begin
  perform app.require(p_store, 'inventory.manage');
  if p_type not in ('entry', 'exit', 'adjustment', 'damage') then perform app.fail('Tipo de movimiento no permitido.'); end if;
  if coalesce(btrim(p_reason), '') = '' then perform app.fail('Indica el motivo del movimiento.'); end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then perform app.fail('Agrega al menos una variante.'); end if;

  for l in
    select (x->>'variant_id')::uuid as variant_id, (x->>'quantity')::integer as quantity
    from jsonb_array_elements(p_lines) x order by 1
  loop
    if l.quantity is null or l.quantity = 0 then perform app.fail('Las cantidades deben ser distintas de cero.'); end if;
    v_qty := case p_type when 'entry' then abs(l.quantity) when 'adjustment' then l.quantity else -abs(l.quantity) end;
    if v_qty < 0 and app.lock_available(p_store, l.variant_id) + v_qty < 0 then
      perform app.fail('La salida supera las unidades disponibles (las reservadas para pedidos no se pueden retirar).');
    end if;
    insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, note, reference_kind, reference_id, reference_label)
    values (p_store, l.variant_id, p_type, v_qty, p_reason, coalesce(p_note, ''), 'manual', v_ref, 'Manual');
    v_count := v_count + 1; v_units := v_units + v_qty;
  end loop;
  perform app.audit(p_store, 'inventory.' || p_type::text, 'inventory_movement', v_ref,
    'Movimiento de inventario: ' || p_reason || ' (' || v_units || ' u.)', p_reason);
  return v_count;
exception when foreign_key_violation then perform app.fail('Una de las variantes no existe en esta tienda.');
end $$;
