-- =====================================================================
-- 0300 · Proveedores y compras
-- Recibir mercancía (parcial o completa) crea movimientos de tipo "purchase".
-- =====================================================================

create type public.purchase_status as enum ('draft', 'ordered', 'partial', 'received', 'cancelled');

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 160),
  contact_name text not null default '',
  email text not null default '',
  phone text not null default '',
  city text not null default '',
  tax_id text not null default '',
  categories text[] not null default '{}',
  lead_time_days integer not null default 0 check (lead_time_days >= 0),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id)
);
create index suppliers_store_name_idx on public.suppliers (store_id, name);
create trigger suppliers_touch before update on public.suppliers for each row execute function app.touch_updated_at();

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  number text not null,
  supplier_id uuid not null,
  status public.purchase_status not null default 'draft',
  expected_at date,
  notes text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id),
  unique (store_id, number),
  foreign key (store_id, supplier_id) references public.suppliers (store_id, id) on delete restrict
);
create index purchases_store_status_idx on public.purchases (store_id, status, created_at desc);
create index purchases_supplier_idx on public.purchases (supplier_id);
create trigger purchases_touch before update on public.purchases for each row execute function app.touch_updated_at();

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  purchase_id uuid not null,
  variant_id uuid not null,
  product_name text not null,
  variant_label text not null,
  quantity integer not null check (quantity > 0),
  received integer not null default 0 check (received >= 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  unique (store_id, id),
  unique (purchase_id, variant_id),
  check (received <= quantity),
  foreign key (store_id, purchase_id) references public.purchases (store_id, id) on delete cascade,
  foreign key (store_id, variant_id) references public.product_variants (store_id, id) on delete restrict
);
create index purchase_items_variant_idx on public.purchase_items (variant_id);

create table public.purchase_receipts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  purchase_id uuid not null,
  received_by uuid references auth.users (id) on delete set null,
  units integer not null check (units > 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (store_id, id),
  foreign key (store_id, purchase_id) references public.purchases (store_id, id) on delete restrict
);
create index purchase_receipts_purchase_idx on public.purchase_receipts (purchase_id, created_at);

create table public.purchase_receipt_items (
  receipt_id uuid not null,
  purchase_item_id uuid not null,
  store_id uuid not null,
  quantity integer not null check (quantity > 0),
  primary key (receipt_id, purchase_item_id),
  foreign key (store_id, receipt_id) references public.purchase_receipts (store_id, id) on delete restrict,
  foreign key (store_id, purchase_item_id) references public.purchase_items (store_id, id) on delete restrict
);
create index purchase_receipt_items_item_idx on public.purchase_receipt_items (purchase_item_id);

-- ---------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------

-- p_items: [{variant_id, quantity, unit_cost}]
create or replace function public.create_purchase(
  p_store uuid, p_supplier uuid, p_items jsonb, p_expected_at date default null, p_notes text default '', p_send boolean default false
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_number text;
begin
  perform app.require(p_store, 'purchases.manage');
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then perform app.fail('Agrega al menos un artículo.'); end if;
  v_number := app.next_number(p_store, 'purchase', 'OC');
  insert into public.purchases (store_id, number, supplier_id, status, expected_at, notes, created_by)
  values (p_store, v_number, p_supplier, (case when p_send then 'ordered' else 'draft' end)::public.purchase_status, p_expected_at, coalesce(p_notes, ''), auth.uid())
  returning id into v_id;
  insert into public.purchase_items (store_id, purchase_id, variant_id, product_name, variant_label, quantity, unit_cost)
  select p_store, v_id, v.id, p.name, v.size || ' / ' || v.color, (x->>'quantity')::integer, (x->>'unit_cost')::numeric
  from jsonb_array_elements(p_items) x
  join public.product_variants v on v.id = (x->>'variant_id')::uuid and v.store_id = p_store
  join public.products p on p.id = v.product_id;
  if (select count(*) from public.purchase_items where purchase_id = v_id) <> jsonb_array_length(p_items) then
    perform app.fail('Una de las variantes no existe en esta tienda o está repetida.');
  end if;
  perform app.audit(p_store, 'purchase.created', 'purchase', v_id, 'Orden de compra ' || v_number);
  return v_id;
exception
  when foreign_key_violation then perform app.fail('El proveedor no existe en esta tienda.');
  when unique_violation then perform app.fail('Hay variantes repetidas en la orden.');
end $$;

create or replace function public.set_purchase_status(p_purchase uuid, p_status public.purchase_status) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare pu public.purchases;
begin
  select * into pu from public.purchases where id = p_purchase for update;
  if not found then perform app.fail('La orden no existe.'); end if;
  perform app.require(pu.store_id, 'purchases.manage');
  if p_status = 'ordered' and pu.status <> 'draft' then perform app.fail('Solo los borradores se pueden enviar.'); end if;
  if p_status = 'cancelled' and exists (select 1 from public.purchase_items where purchase_id = p_purchase and received > 0) then
    perform app.fail('No se puede cancelar una orden con mercancía recibida.');
  end if;
  if p_status not in ('ordered', 'cancelled') then perform app.fail('Cambio de estado no permitido.'); end if;
  update public.purchases set status = p_status where id = p_purchase;
  perform app.audit(pu.store_id, 'purchase.' || p_status::text, 'purchase', p_purchase, 'Orden ' || pu.number || ': ' || p_status::text);
end $$;

-- p_quantities: {"<purchase_item_id>": cantidad_recibida_ahora}
create or replace function public.receive_purchase(p_purchase uuid, p_quantities jsonb, p_note text default '') returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare pu public.purchases; it public.purchase_items; v_qty integer; v_units integer := 0; v_receipt uuid := gen_random_uuid();
begin
  select * into pu from public.purchases where id = p_purchase for update;
  if not found then perform app.fail('La orden no existe.'); end if;
  perform app.require(pu.store_id, 'purchases.manage');
  if pu.status not in ('ordered', 'partial') then perform app.fail('Solo se reciben órdenes enviadas al proveedor.'); end if;

  insert into public.purchase_receipts (id, store_id, purchase_id, received_by, units, note)
  values (v_receipt, pu.store_id, p_purchase, auth.uid(), 1, coalesce(p_note, ''));

  for it in select * from public.purchase_items where purchase_id = p_purchase order by variant_id for update loop
    v_qty := coalesce((p_quantities ->> it.id::text)::integer, 0);
    continue when v_qty = 0;
    if v_qty < 0 or it.received + v_qty > it.quantity then
      perform app.fail('No puedes recibir más de lo pedido de ' || it.product_name || ' (' || it.variant_label || ').');
    end if;
    update public.purchase_items set received = received + v_qty where id = it.id;
    insert into public.purchase_receipt_items (receipt_id, purchase_item_id, store_id, quantity) values (v_receipt, it.id, pu.store_id, v_qty);
    insert into public.inventory_movements (store_id, variant_id, type, quantity, reason, note, reference_kind, reference_id, reference_label)
    values (pu.store_id, it.variant_id, 'purchase', v_qty, 'Recepción de compra', coalesce(p_note, ''), 'purchase', p_purchase, pu.number);
    v_units := v_units + v_qty;
  end loop;
  if v_units = 0 then perform app.fail('Indica al menos una cantidad recibida.'); end if;

  update public.purchase_receipts set units = v_units where id = v_receipt;
  update public.purchases
     set status = case when exists (select 1 from public.purchase_items where purchase_id = p_purchase and received < quantity)
                       then 'partial'::public.purchase_status else 'received'::public.purchase_status end
   where id = p_purchase;
  perform app.audit(pu.store_id, 'purchase.received', 'purchase', p_purchase, 'Recepción de ' || v_units || ' u. de ' || pu.number, '', '{}'::jsonb);
end $$;
