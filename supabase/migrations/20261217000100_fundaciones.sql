-- =====================================================================
-- 0100 · Fundaciones: plataforma, tiendas, usuarios, membresías, roles,
-- permisos, auditoría y utilidades compartidas.
--
-- Convenciones (ver docs/backend/diseno-base-de-datos.md):
--   * Toda tabla comercial tiene store_id y UNIQUE (store_id, id) para que
--     las tablas hijas usen llaves foráneas compuestas (store_id, x_id):
--     así es imposible referenciar un registro de otra tienda.
--   * Las funciones auxiliares viven en el esquema "app", que no se expone
--     por la API de Supabase.
--   * Dinero en numeric(14,2) (COP). Cantidades en integer.
-- =====================================================================

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.store_status as enum ('trial', 'active', 'suspended');
create type public.store_role as enum ('OWNER', 'ADMIN', 'SELLER');
create type public.member_status as enum ('invited', 'active', 'disabled');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled');

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Error de negocio legible para la interfaz (código P0001 + mensaje en español).
create or replace function app.fail(p_message text) returns void
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = p_message;
end $$;

-- ---------------------------------------------------------------------
-- Plataforma
-- ---------------------------------------------------------------------
create table public.subscription_plans (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  name text not null,
  price_monthly numeric(14,2) not null check (price_monthly >= 0),
  max_users integer not null check (max_users > 0),
  max_products integer not null check (max_products > 0),
  storage_gb integer not null check (storage_gb > 0),
  features text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 60),
  name text not null check (length(btrim(name)) between 1 and 120),
  status public.store_status not null default 'trial',
  plan_id text not null references public.subscription_plans (id),
  currency char(3) not null default 'COP',
  timezone text not null default 'America/Bogota',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index stores_plan_idx on public.stores (plan_id);
create index stores_status_idx on public.stores (status);
create trigger stores_touch before update on public.stores for each row execute function app.touch_updated_at();

-- Perfil público y configuración comercial de la tienda (1:1 con stores).
create table public.store_settings (
  store_id uuid primary key references public.stores (id) on delete cascade,
  tagline text not null default '',
  description text not null default '',
  city text not null default '',
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  whatsapp text not null default '',
  tax_id text not null default '',
  brand_color text not null default '#1f1b16' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_path text,
  -- Políticas comerciales (decisiones pendientes: valores iniciales del prototipo)
  seller_discount_limit numeric(5,2) not null default 10 check (seller_discount_limit between 0 and 100),
  max_discount numeric(5,2) not null default 30 check (max_discount between 0 and 100),
  reservation_minutes integer not null default 2880 check (reservation_minutes between 15 and 43200),
  shipping_fee numeric(14,2) not null default 12000 check (shipping_fee >= 0),
  updated_at timestamptz not null default now(),
  check (seller_discount_limit <= max_discount)
);
create trigger store_settings_touch before update on public.store_settings for each row execute function app.touch_updated_at();

-- Perfil global del usuario (separado de su rol en cada tienda).
create table public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger user_profiles_touch before update on public.user_profiles for each row execute function app.touch_updated_at();

create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.user_profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.handle_new_user();

-- Operadores de la plataforma. Se administra solo por SQL (no hay API para esto).
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- Membresía de un usuario en una tienda, con su rol.
create table public.store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.store_role not null,
  status public.member_status not null default 'active',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, user_id),
  unique (store_id, id)
);
-- Las políticas RLS buscan siempre por (user_id, store_id): este índice las sirve.
create index store_members_user_idx on public.store_members (user_id, store_id) include (role, status);
-- Un único propietario por tienda (decisión pendiente de confirmar).
create unique index store_members_one_owner on public.store_members (store_id) where role = 'OWNER';
create trigger store_members_touch before update on public.store_members for each row execute function app.touch_updated_at();

-- Permisos por rol. Se consulta desde app.has_permission().
create table public.role_permissions (
  role public.store_role not null,
  permission text not null,
  primary key (role, permission)
);

insert into public.role_permissions (role, permission)
select r.role::public.store_role, p.permission
from (values
  ('catalog.manage',   array['OWNER','ADMIN']),
  ('inventory.manage', array['OWNER','ADMIN']),
  ('purchases.manage', array['OWNER','ADMIN']),
  ('sales.create',     array['OWNER','ADMIN','SELLER']),
  ('sales.void',       array['OWNER','ADMIN']),
  ('sales.return',     array['OWNER','ADMIN']),
  ('discount.extended',array['OWNER','ADMIN']),
  ('cash.operate',     array['OWNER','ADMIN','SELLER']),
  ('cash.manage',      array['OWNER','ADMIN']),
  ('customers.manage', array['OWNER','ADMIN','SELLER']),
  ('customers.full',   array['OWNER','ADMIN']),
  ('orders.manage',    array['OWNER','ADMIN','SELLER']),
  ('orders.cancel',    array['OWNER','ADMIN']),
  ('reports.view',     array['OWNER','ADMIN']),
  ('costs.view',       array['OWNER','ADMIN']),
  ('settings.manage',  array['OWNER','ADMIN']),
  ('members.manage',   array['OWNER','ADMIN']),
  ('audit.view',       array['OWNER','ADMIN']),
  ('billing.manage',   array['OWNER'])
) as p(permission, roles)
cross join lateral unnest(p.roles) as r(role);

-- ---------------------------------------------------------------------
-- Suscripciones
-- ---------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  plan_id text not null references public.subscription_plans (id),
  status public.subscription_status not null default 'trialing',
  amount numeric(14,2) not null default 0 check (amount >= 0),
  started_at timestamptz not null default now(),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, id)
);
-- Una suscripción vigente por tienda.
create unique index subscriptions_one_current on public.subscriptions (store_id) where status <> 'canceled';
create index subscriptions_plan_idx on public.subscriptions (plan_id);
create trigger subscriptions_touch before update on public.subscriptions for each row execute function app.touch_updated_at();

create table public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  subscription_id uuid not null,
  description text not null,
  created_at timestamptz not null default now(),
  foreign key (store_id, subscription_id) references public.subscriptions (store_id, id) on delete cascade
);
create index subscription_events_sub_idx on public.subscription_events (subscription_id, created_at desc);

-- ---------------------------------------------------------------------
-- Auditoría (solo inserción; nunca se edita ni se borra)
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  store_id uuid not null references public.stores (id) on delete restrict,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  summary text not null default '',
  reason text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- Feed de actividad: "últimos eventos de mi tienda".
create index audit_logs_store_created_idx on public.audit_logs (store_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (store_id, entity, entity_id);

create table public.platform_audit_events (
  id bigint generated always as identity primary key,
  store_id uuid not null references public.stores (id) on delete restrict,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('store_suspended', 'store_activated', 'plan_changed', 'support_access_requested', 'support_access_granted')),
  reason text not null check (length(btrim(reason)) > 0),
  created_at timestamptz not null default now()
);
create index platform_audit_store_idx on public.platform_audit_events (store_id, created_at desc);

create or replace function app.block_mutation() returns trigger
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = 'Este registro es histórico y no se puede modificar ni borrar.';
end $$;
create trigger audit_logs_append_only before update or delete on public.audit_logs for each row execute function app.block_mutation();
create trigger platform_audit_append_only before update or delete on public.platform_audit_events for each row execute function app.block_mutation();

create or replace function app.audit(
  p_store uuid, p_action text, p_entity text, p_entity_id uuid,
  p_summary text default '', p_reason text default '', p_data jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.audit_logs (store_id, actor_id, action, entity, entity_id, summary, reason, data)
  values (p_store, auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_summary, ''), coalesce(p_reason, ''), coalesce(p_data, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------
-- Consecutivos por tienda (V-0001, D-0001, OC-0001, P-0001)
-- ---------------------------------------------------------------------
create table public.store_counters (
  store_id uuid not null references public.stores (id) on delete cascade,
  kind text not null,
  last_value bigint not null default 0,
  primary key (store_id, kind)
);

create or replace function app.next_number(p_store uuid, p_kind text, p_prefix text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare v bigint;
begin
  insert into public.store_counters (store_id, kind, last_value) values (p_store, p_kind, 1)
  on conflict (store_id, kind) do update set last_value = public.store_counters.last_value + 1
  returning last_value into v;
  return p_prefix || '-' || lpad(v::text, 4, '0');
end $$;

-- ---------------------------------------------------------------------
-- Funciones de autorización (usadas por RLS y por las RPC)
-- SECURITY DEFINER para no depender de RLS de store_members y evitar recursión.
-- ---------------------------------------------------------------------
create or replace function app.is_platform_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function app.member_role(p_store uuid) returns public.store_role
language sql stable security definer set search_path = public, pg_temp as $$
  select m.role from public.store_members m
  where m.store_id = p_store and m.user_id = auth.uid() and m.status = 'active';
$$;

create or replace function app.is_member(p_store uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.store_members m
    where m.store_id = p_store and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create or replace function app.has_permission(p_store uuid, p_permission text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.store_members m
    join public.role_permissions rp on rp.role = m.role and rp.permission = p_permission
    where m.store_id = p_store and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

-- Tienda que acepta operaciones de escritura (una tienda suspendida queda en solo lectura).
create or replace function app.store_is_writable(p_store uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.stores where id = p_store and status <> 'suspended');
$$;

create or replace function app.can_write(p_store uuid, p_permission text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select app.has_permission(p_store, p_permission) and app.store_is_writable(p_store);
$$;

-- Para las RPC: falla con un mensaje claro si no hay permiso.
create or replace function app.require(p_store uuid, p_permission text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Debes iniciar sesión.';
  end if;
  if not app.has_permission(p_store, p_permission) then
    raise exception using errcode = '42501', message = 'No tienes permiso para esta operación.';
  end if;
  if not app.store_is_writable(p_store) then
    raise exception using errcode = 'P0001', message = 'La tienda está suspendida: solo se permite consultar.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- RPC de onboarding y administración de equipo
-- ---------------------------------------------------------------------

-- Crea una tienda con su configuración, el usuario actual como OWNER y una
-- suscripción de prueba. (Decisión pendiente: registro abierto o solo por superadmin.)
create or replace function public.create_store(p_name text, p_slug text, p_plan_id text default 'basic')
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_store uuid; v_sub uuid;
begin
  if auth.uid() is null then perform app.fail('Debes iniciar sesión.'); end if;
  if exists (select 1 from public.stores where slug = lower(p_slug)) then
    perform app.fail('Ya existe una tienda con esa dirección.');
  end if;
  insert into public.stores (name, slug, plan_id) values (btrim(p_name), lower(p_slug), p_plan_id) returning id into v_store;
  insert into public.store_settings (store_id) values (v_store);
  insert into public.store_members (store_id, user_id, role, status) values (v_store, auth.uid(), 'OWNER', 'active');
  insert into public.subscriptions (store_id, plan_id, status, current_period_end)
  values (v_store, p_plan_id, 'trialing', now() + interval '14 days') returning id into v_sub;
  insert into public.subscription_events (store_id, subscription_id, description) values (v_store, v_sub, 'Inicio de periodo de prueba');
  insert into public.cash_registers (store_id, name) values (v_store, 'Caja principal');
  perform app.audit(v_store, 'store.created', 'store', v_store, 'Tienda creada');
  return v_store;
end $$;

-- Cambia el rol o el estado de un miembro. Reglas:
--   * Nadie cambia su propio rol ni se desactiva a sí mismo.
--   * Solo el OWNER modifica administradores; nadie modifica al OWNER por aquí.
--   * El rol OWNER no se asigna por esta vía (transferencia de propiedad = proceso aparte).
create or replace function public.update_store_member(p_member uuid, p_role public.store_role default null, p_status public.member_status default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.store_members; v_actor_role public.store_role;
begin
  select * into m from public.store_members where id = p_member for update;
  if not found then perform app.fail('El usuario no existe.'); end if;
  perform app.require(m.store_id, 'members.manage');
  v_actor_role := app.member_role(m.store_id);
  if m.user_id = auth.uid() then perform app.fail('No puedes cambiar tu propio acceso.'); end if;
  if m.role = 'OWNER' then perform app.fail('El propietario no se puede modificar desde aquí.'); end if;
  if p_role = 'OWNER' then perform app.fail('La transferencia de propiedad es un proceso aparte.'); end if;
  if v_actor_role <> 'OWNER' and (m.role = 'ADMIN' or p_role = 'ADMIN') then
    perform app.fail('Solo el propietario gestiona administradores.');
  end if;
  update public.store_members
     set role = coalesce(p_role, role), status = coalesce(p_status, status)
   where id = p_member;
  perform app.audit(m.store_id, 'member.updated', 'store_member', p_member, 'Permisos de usuario actualizados', '',
    jsonb_build_object('from_role', m.role, 'to_role', coalesce(p_role, m.role), 'from_status', m.status, 'to_status', coalesce(p_status, m.status)));
end $$;
