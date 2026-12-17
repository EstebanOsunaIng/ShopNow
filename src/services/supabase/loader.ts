import type { DemoDatabase } from "@/services/demo-database"
import type { Database } from "@/lib/supabase/database.types"
import type {
  ActivityEvent,
  ActivityKind,
  CashSession,
  Category,
  Customer,
  GarmentGlyph,
  InventoryMovement,
  Order,
  Plan,
  PlanId,
  PlatformAuditEvent,
  Product,
  Purchase,
  Sale,
  SaleReturn,
  Store,
  StoreUser,
  Subscription,
  Supplier,
  Variant,
} from "@/types/domain"
import { supabase, supabaseAnon } from "@/lib/supabase/client"
import { productImageUrl } from "@/lib/supabase/config"
import { plans as planCopy } from "@/mocks/platform"
import { initials } from "@/lib/format"
import { DomainError } from "@/lib/errors"
import { emptyDatabase } from "@/stores/demo-store"

/**
 * Carga los datos reales desde Supabase y los convierte a los modelos que ya
 * usa la interfaz (DemoDatabase). Todas las consultas pasan por RLS: cada
 * usuario solo recibe filas de sus tiendas, y el visitante de la tienda
 * virtual solo las columnas públicas.
 */

type Tables = Database["public"]["Tables"]
type Row<T extends keyof Tables> = Tables[T]["Row"]

const PAGE = 1000

/** Convierte un error de PostgREST en un mensaje que la interfaz puede mostrar. */
export function toDomainError(error: { message: string; code?: string } | null): DomainError | null {
  if (!error) return null
  if (error.code === "P0001") return new DomainError(error.message)
  if (error.code === "23505") return new DomainError("Ya existe un registro con esos datos (correo, SKU o código repetido).")
  if (error.code === "42501" || error.code === "PGRST301") return new DomainError("No tienes permiso para realizar esta acción.")
  if (error.code === "23514") return new DomainError("Los datos no cumplen las reglas de la tienda.")
  return new DomainError(`No se pudo completar la operación: ${error.message}`)
}

type PgError = { message: string; code?: string } | null

/** Throws the PostgREST error as a DomainError; keeps `null` for empty single-row reads. */
export function check<R extends { data: unknown; error: PgError }>(result: R): R["data"] {
  const err = toDomainError(result.error)
  if (err) throw err
  return result.data
}

/** Lee todas las páginas de una consulta (PostgREST devuelve como máximo 1000 filas). */
async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PgError }>, cap = 20000): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; from < cap; from += PAGE) {
    const page: T[] = check(await query(from, from + PAGE - 1)) ?? []
    rows.push(...page)
    if (page.length < PAGE) break
  }
  return rows
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const row of rows) {
    const k = key(row)
    const list = map.get(k)
    if (list) list.push(row)
    else map.set(k, [row])
  }
  return map
}

/* ------------------------------------------------------------------ */
/* Mapeos fila → modelo de la interfaz                                  */
/* ------------------------------------------------------------------ */

type StoreRow = Pick<Row<"stores">, "id" | "slug" | "name" | "status" | "currency"> & Partial<Pick<Row<"stores">, "plan_id" | "created_at">>
type SettingsRow = Partial<Row<"store_settings">>

function toStore(s: StoreRow, cfg: SettingsRow | undefined, extra: { ownerName?: string; metrics?: Store["metrics"] } = {}): Store {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    tagline: cfg?.tagline ?? "",
    description: cfg?.description ?? "",
    city: cfg?.city ?? "",
    address: cfg?.address ?? "",
    phone: cfg?.phone ?? "",
    email: cfg?.email ?? "",
    whatsapp: cfg?.whatsapp ?? "",
    ownerName: extra.ownerName ?? "",
    taxId: cfg?.tax_id ?? "",
    currency: "COP",
    status: s.status,
    planId: (s.plan_id ?? "basic") as PlanId,
    createdAt: s.created_at ?? new Date().toISOString(),
    brandColor: cfg?.brand_color || "#8a6a4f",
    shippingFee: cfg?.shipping_fee === undefined ? undefined : Number(cfg.shipping_fee),
    metrics: extra.metrics ?? { monthlyGMV: 0, orders30d: 0, activeProducts: 0, users: 0 },
  }
}

function toPlan(p: Row<"subscription_plans">): Plan {
  return {
    id: p.id as PlanId,
    name: p.name,
    priceMonthly: Number(p.price_monthly),
    description: planCopy.find((c) => c.id === p.id)?.description ?? "",
    limits: { users: p.max_users, products: p.max_products, storageGb: p.storage_gb },
    features: p.features,
  }
}

type ProductRow = Omit<Row<"products">, "cost" | "updated_at"> & { cost?: number; updated_at?: string }
type VariantRow = Omit<Row<"product_variants">, "barcode" | "stock" | "min_stock" | "created_at" | "updated_at"> &
  Partial<Pick<Row<"product_variants">, "barcode" | "stock" | "min_stock">>

const GLYPHS: GarmentGlyph[] = ["shirt", "dress", "pants", "jacket", "bag", "shoe", "hat", "accessory"]

type ImageRow = Pick<Row<"product_images">, "id" | "product_id" | "storage_path" | "alt" | "sort_order">

/**
 * Las fotos subidas van primero; detrás quedan las ilustraciones por color
 * (la tienda virtual las usa para mostrar cada color).
 */
function toProduct(p: ProductRow, variants: VariantRow[], photos: ImageRow[] = []): Product {
  const colors = [...new Map(variants.map((v) => [v.color, v.color_hex])).entries()]
  const tone = colors[0]?.[1] ?? "#d8cfc4"
  const photoImages = [...photos]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((img) => ({ id: img.id, tone, label: img.alt || p.name, url: productImageUrl(img.storage_path), storagePath: img.storage_path }))
  return {
    id: p.id,
    storeId: p.store_id,
    name: p.name,
    description: p.description,
    categoryId: p.category_id ?? "",
    sku: p.sku,
    price: Number(p.price),
    cost: Number(p.cost ?? 0),
    status: p.status,
    images: [...photoImages, ...(colors.length > 0 ? colors.map(([color, hex], i) => ({ id: `${p.id}_img_${i}`, tone: hex, label: color })) : [{ id: `${p.id}_img_0`, tone: "#d8cfc4", label: "Producto" }])],
    glyph: (GLYPHS as string[]).includes(p.glyph) ? (p.glyph as GarmentGlyph) : "shirt",
    featured: p.featured,
    createdAt: p.created_at,
    updatedAt: p.updated_at ?? p.created_at,
  }
}

function toVariant(v: VariantRow, stock?: number): Variant {
  return {
    id: v.id,
    storeId: v.store_id,
    productId: v.product_id,
    size: v.size,
    color: v.color,
    colorHex: v.color_hex,
    sku: v.sku,
    barcode: v.barcode ?? "",
    stock: stock ?? v.stock ?? 0,
    minStock: v.min_stock ?? 0,
  }
}

function toCategory(c: Pick<Row<"categories">, "id" | "store_id" | "name" | "slug" | "description">): Category {
  return { id: c.id, storeId: c.store_id, name: c.name, slug: c.slug, description: c.description }
}

const ACTIVITY_KIND: Record<string, ActivityKind> = {
  sale: "sale", return: "sale", order: "order", product: "product", purchase: "purchase",
  cash_session: "cash", customer: "customer", store_member: "settings", store: "settings", inventory: "inventory",
}

function activityHref(entity: string, id: string | null): string | undefined {
  if (!id) return undefined
  switch (entity) {
    case "sale": return `/sales/${id}`
    case "order": return `/orders/${id}`
    case "product": return `/products/${id}`
    case "purchase": return `/purchases/${id}`
    case "cash_session": return "/cash-register"
    case "return": return "/sales/returns"
    default: return undefined
  }
}

/* ------------------------------------------------------------------ */
/* Panel de la tienda                                                   */
/* ------------------------------------------------------------------ */

/** user_id (auth) → id de la membresía; se necesita para update_store_member. */
export const memberIdByUser = new Map<string, string>()

export interface Membership {
  storeId: string
  role: StoreUser["role"]
  status: StoreUser["status"]
  store: Store
}

/** Tiendas a las que pertenece el usuario con sesión (pantalla "Elige una tienda"). */
export async function loadMemberships(userId: string): Promise<Membership[]> {
  const db = supabase()
  const members = check(await db.from("store_members").select("store_id, role, status").eq("user_id", userId)) ?? []
  if (members.length === 0) return []
  const ids = members.map((m) => m.store_id)
  const [stores, settings] = await Promise.all([
    db.from("stores").select("id, slug, name, status, currency, plan_id, created_at").in("id", ids).then(check),
    db.from("store_settings").select("*").in("store_id", ids).then(check),
  ])
  const cfg = new Map((settings ?? []).map((s) => [s.store_id, s]))
  const byId = new Map((stores ?? []).map((s) => [s.id, s]))
  return members
    .filter((m) => byId.has(m.store_id))
    .map((m) => ({ storeId: m.store_id, role: m.role, status: m.status, store: toStore(byId.get(m.store_id)!, cfg.get(m.store_id)) }))
}

export async function isPlatformAdmin(userId: string): Promise<boolean> {
  const rows = check(await supabase().from("platform_admins").select("user_id").eq("user_id", userId)) ?? []
  return rows.length > 0
}

export async function loadAdminDatabase(storeId: string): Promise<DemoDatabase> {
  const db = supabase()
  // Every table passed here has a store_id column; the cast only bridges the generic.
  const byStore = <T extends keyof Tables>(table: T) => db.from(table).select("*").eq("store_id" as never, storeId as never)

  const [storeRows, settingsRows, planRows, subscriptionRows, members] = await Promise.all([
    db.from("stores").select("*").eq("id", storeId).then(check),
    db.from("store_settings").select("*").eq("store_id", storeId).then(check),
    db.from("subscription_plans").select("*").order("price_monthly").then(check),
    byStore("subscriptions").then(check),
    db.from("store_members").select("*").eq("store_id", storeId).then(check),
  ])
  const storeRow = storeRows?.[0]
  if (!storeRow) throw new DomainError("No tienes acceso a esta tienda.")

  const userIds = (members ?? []).map((m) => m.user_id)
  const [profiles, subscriptionEvents, registers] = await Promise.all([
    userIds.length ? db.from("user_profiles").select("*").in("id", userIds).then(check) : Promise.resolve([] as Row<"user_profiles">[]),
    byStore("subscription_events").then(check),
    byStore("cash_registers").then(check),
  ])

  const [
    categories, products, variants, images, movements, suppliers, purchases, purchaseItems, receipts,
    customers, sales, saleItems, returns, returnItems, orders, orderItems, orderHistory, sessions, cashMovements, audit,
  ] = await Promise.all([
    all<Row<"categories">>((a, b) => byStore("categories").order("sort_order").range(a, b)),
    all<Row<"products">>((a, b) => byStore("products").order("created_at").range(a, b)),
    all<Row<"product_variants">>((a, b) => byStore("product_variants").eq("is_active", true).order("created_at").range(a, b)),
    all<Row<"product_images">>((a, b) => byStore("product_images").order("sort_order").range(a, b)),
    all<Row<"inventory_movements">>((a, b) => byStore("inventory_movements").order("created_at", { ascending: false }).range(a, b), 3000),
    all<Row<"suppliers">>((a, b) => byStore("suppliers").order("name").range(a, b)),
    all<Row<"purchases">>((a, b) => byStore("purchases").order("created_at").range(a, b)),
    all<Row<"purchase_items">>((a, b) => byStore("purchase_items").range(a, b)),
    all<Row<"purchase_receipts">>((a, b) => byStore("purchase_receipts").order("created_at").range(a, b)),
    all<Row<"customers">>((a, b) => byStore("customers").order("created_at").range(a, b)),
    all<Row<"sales">>((a, b) => byStore("sales").order("created_at").range(a, b)),
    all<Row<"sale_items">>((a, b) => byStore("sale_items").range(a, b)),
    all<Row<"returns">>((a, b) => byStore("returns").order("created_at").range(a, b)),
    all<Row<"return_items">>((a, b) => byStore("return_items").range(a, b)),
    all<Row<"orders">>((a, b) => byStore("orders").order("created_at").range(a, b)),
    all<Row<"order_items">>((a, b) => byStore("order_items").range(a, b)),
    all<Row<"order_status_history">>((a, b) => byStore("order_status_history").order("created_at").range(a, b)),
    all<Row<"cash_sessions">>((a, b) => byStore("cash_sessions").order("opened_at").range(a, b)),
    all<Row<"cash_movements">>((a, b) => byStore("cash_movements").order("created_at").range(a, b)),
    all<Row<"audit_logs">>((a, b) => byStore("audit_logs").order("created_at", { ascending: false }).range(a, b), 1000),
  ])

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]))
  memberIdByUser.clear()
  const users: StoreUser[] = (members ?? []).map((m) => {
    memberIdByUser.set(m.user_id, m.id)
    const p = profileById.get(m.user_id)
    const name = p?.full_name || p?.email || "Usuario"
    return { id: m.user_id, storeId, name, email: p?.email ?? "", role: m.role, status: m.status, lastActiveAt: m.updated_at, initials: initials(name) }
  })

  const variantsByProduct = groupBy(variants, (v) => v.product_id)
  const imagesByProduct = groupBy(images, (i) => i.product_id)
  const variantById = new Map(variants.map((v) => [v.id, v]))

  const itemsByPurchase = groupBy(purchaseItems, (i) => i.purchase_id)
  const receiptsByPurchase = groupBy(receipts, (r) => r.purchase_id)
  const saleItemsBySale = groupBy(saleItems, (i) => i.sale_id)
  const returnItemsByReturn = groupBy(returnItems, (i) => i.return_id)
  const orderItemsByOrder = groupBy(orderItems, (i) => i.order_id)
  const historyByOrder = groupBy(orderHistory, (h) => h.order_id)
  const movementsBySession = groupBy(cashMovements, (m) => m.session_id)
  const registerName = new Map((registers ?? []).map((r) => [r.id, r.name]))
  const eventsBySubscription = groupBy(subscriptionEvents ?? [], (e) => e.subscription_id)

  const since = Date.now() - 30 * 86400000
  const recentSales = sales.filter((s) => s.status !== "voided" && new Date(s.created_at).getTime() >= since)
  const owner = users.find((u) => u.role === "OWNER")

  const store = toStore(storeRow, settingsRows?.[0], {
    ownerName: owner?.name,
    metrics: {
      monthlyGMV: recentSales.reduce((acc, s) => acc + Number(s.total), 0),
      orders30d: recentSales.length + orders.filter((o) => new Date(o.created_at).getTime() >= since).length,
      activeProducts: products.filter((p) => p.status === "active").length,
      users: users.length,
    },
  })

  return {
    stores: [store],
    plans: (planRows ?? []).map(toPlan),
    subscriptions: (subscriptionRows ?? []).map((s): Subscription => ({
      id: s.id, storeId: s.store_id, planId: s.plan_id as PlanId, status: s.status, startedAt: s.started_at,
      currentPeriodEnd: s.current_period_end, amount: Number(s.amount),
      events: (eventsBySubscription.get(s.id) ?? []).map((e) => ({ date: e.created_at, description: e.description })),
    })),
    users,
    categories: categories.map(toCategory),
    products: products.map((p) => toProduct(p, variantsByProduct.get(p.id) ?? [], imagesByProduct.get(p.id))),
    variants: variants.map((v) => toVariant(v)),
    movements: movements.map((m): InventoryMovement => ({
      id: m.id, storeId: m.store_id, variantId: m.variant_id, productId: variantById.get(m.variant_id)?.product_id ?? "",
      type: m.type, quantity: m.quantity, balanceAfter: m.balance_after, reason: m.reason, note: m.note,
      userId: m.user_id ?? "", date: m.created_at,
      reference: m.reference_id
        ? { kind: m.reference_kind === "initial" ? "manual" : (m.reference_kind as NonNullable<InventoryMovement["reference"]>["kind"]), id: m.reference_id, label: m.reference_label ?? "" }
        : undefined,
    })),
    suppliers: suppliers.map((s): Supplier => ({
      id: s.id, storeId: s.store_id, name: s.name, contactName: s.contact_name, email: s.email, phone: s.phone, city: s.city,
      taxId: s.tax_id, categories: s.categories, leadTimeDays: s.lead_time_days, status: s.status === "inactive" ? "inactive" : "active",
    })),
    purchases: purchases.map((p): Purchase => ({
      id: p.id, storeId: p.store_id, number: p.number, supplierId: p.supplier_id, status: p.status, createdAt: p.created_at,
      expectedAt: p.expected_at ?? p.created_at, notes: p.notes,
      items: (itemsByPurchase.get(p.id) ?? []).map((i) => ({
        variantId: i.variant_id, productId: variantById.get(i.variant_id)?.product_id ?? "", productName: i.product_name,
        variantLabel: i.variant_label, quantity: i.quantity, received: i.received, unitCost: Number(i.unit_cost),
      })),
      receipts: (receiptsByPurchase.get(p.id) ?? []).map((r) => ({ date: r.created_at, userId: r.received_by ?? "", units: r.units, note: r.note })),
    })),
    customers: customers.map((c): Customer => ({
      id: c.id, storeId: c.store_id, name: c.name, email: c.email ?? "", phone: c.phone, city: c.city, document: c.document,
      createdAt: c.created_at, tags: c.tags, preferredSize: c.preferred_size || undefined, notes: c.notes,
    })),
    sales: sales.map((s): Sale => ({
      id: s.id, storeId: s.store_id, number: s.number, date: s.created_at, customerId: s.customer_id, sellerId: s.seller_id ?? "",
      channel: s.channel, subtotal: Number(s.subtotal), discount: Number(s.discount), total: Number(s.total),
      paymentMethod: s.payment_method, status: s.status, discountAuthorizedBy: s.discount_authorized_by ?? undefined, orderId: s.order_id ?? undefined,
      items: (saleItemsBySale.get(s.id) ?? []).map((i) => ({
        variantId: i.variant_id, productId: i.product_id, productName: i.product_name, variantLabel: i.variant_label, sku: i.sku,
        unitPrice: Number(i.unit_price), unitCost: Number(i.unit_cost), quantity: i.quantity, discount: Number(i.discount),
      })),
    })),
    returns: returns.map((r): SaleReturn => ({
      id: r.id, storeId: r.store_id, number: r.number, saleId: r.sale_id, date: r.created_at, userId: r.user_id ?? "",
      reason: r.reason, amount: Number(r.amount), refundMethod: r.refund_method,
      items: (returnItemsByReturn.get(r.id) ?? []).map((i) => ({
        variantId: i.variant_id, productName: i.product_name, variantLabel: i.variant_label, quantity: i.quantity,
        unitPrice: Number(i.unit_price), condition: i.condition,
      })),
    })),
    orders: orders.map((o): Order => ({
      id: o.id, storeId: o.store_id, number: o.number, customerId: o.customer_id, date: o.created_at,
      subtotal: Number(o.subtotal), shipping: Number(o.shipping), total: Number(o.total), status: o.status,
      deliveryMethod: o.delivery_method, address: o.address, paymentMethod: o.payment_method, notes: o.notes,
      items: (orderItemsByOrder.get(o.id) ?? []).map((i) => ({
        variantId: i.variant_id, productId: i.product_id, productName: i.product_name, variantLabel: i.variant_label,
        unitPrice: Number(i.unit_price), quantity: i.quantity,
      })),
      history: (historyByOrder.get(o.id) ?? []).map((h) => ({ status: h.status, date: h.created_at, note: h.note, userId: h.user_id ?? undefined })),
    })),
    cashSessions: sessions.map((s): CashSession => ({
      id: s.id, storeId: s.store_id, register: registerName.get(s.register_id) ?? "Caja", openedAt: s.opened_at, closedAt: s.closed_at,
      openedBy: s.opened_by ?? "", closedBy: s.closed_by ?? undefined, openingAmount: Number(s.opening_amount),
      countedAmount: s.counted_cash === null ? undefined : Number(s.counted_cash), status: s.status === "closed" ? "closed" : "open",
      movements: (movementsBySession.get(s.id) ?? []).map((m) => ({
        id: m.id, type: m.type, amount: Number(m.amount), concept: m.concept, date: m.created_at, userId: m.user_id ?? "", paymentMethod: m.payment_method,
      })),
    })),
    activity: audit.map((a): ActivityEvent => ({
      id: String(a.id), storeId: a.store_id, kind: ACTIVITY_KIND[a.entity] ?? "settings", title: a.summary || a.action,
      detail: a.reason, date: a.created_at, userId: a.actor_id, href: activityHref(a.entity, a.entity_id),
    })),
    platformAudit: [],
  }
}

/* ------------------------------------------------------------------ */
/* Tienda virtual (visitante anónimo)                                   */
/* ------------------------------------------------------------------ */

export async function loadStorefrontDatabase(slug: string): Promise<DemoDatabase> {
  const db = supabaseAnon()
  const storeRow = check(await db.from("stores").select("id, slug, name, status, currency, timezone").eq("slug", slug).maybeSingle())
  if (!storeRow) return emptyDatabase()
  const storeId = storeRow.id
  const [settings, categories, products, variants, images] = await Promise.all([
    db.from("store_settings").select("store_id, tagline, description, city, address, phone, email, whatsapp, brand_color, logo_path, shipping_fee").eq("store_id", storeId).maybeSingle().then(check),
    all<Pick<Row<"categories">, "id" | "store_id" | "name" | "slug" | "description" | "sort_order">>((a, b) =>
      db.from("categories").select("id, store_id, name, slug, description, sort_order").eq("store_id", storeId).order("sort_order").range(a, b)),
    all<ProductRow>((a, b) =>
      db.from("products").select("id, store_id, category_id, name, description, sku, price, status, featured, glyph, created_at").eq("store_id", storeId).eq("status", "active").order("created_at").range(a, b)),
    all<VariantRow>((a, b) =>
      db.from("product_variants").select("id, store_id, product_id, size, color, color_hex, sku, is_active").eq("store_id", storeId).eq("is_active", true).range(a, b)),
    all<ImageRow>((a, b) =>
      db.from("product_images").select("id, product_id, storage_path, alt, sort_order").eq("store_id", storeId).order("sort_order").range(a, b)),
  ])
  const available = new Map<string, number>()
  for (let i = 0; i < variants.length; i += 200) {
    const ids = variants.slice(i, i + 200).map((v) => v.id)
    const rows = check(await db.rpc("storefront_availability", { p_store_slug: slug, p_variant_ids: ids })) ?? []
    for (const r of rows) available.set(r.variant_id, r.available)
  }
  const variantsByProduct = groupBy(variants, (v) => v.product_id)
  const imagesByProduct = groupBy(images, (i) => i.product_id)
  return {
    ...emptyDatabase(),
    stores: [toStore(storeRow, settings ?? undefined)],
    categories: categories.map(toCategory),
    products: products.map((p) => toProduct(p, variantsByProduct.get(p.id) ?? [], imagesByProduct.get(p.id))),
    variants: variants.map((v) => toVariant(v, available.get(v.id) ?? 0)),
  }
}

/* ------------------------------------------------------------------ */
/* Plataforma (superadmin)                                              */
/* ------------------------------------------------------------------ */

export async function loadPlatformDatabase(): Promise<DemoDatabase> {
  const db = supabase()
  const [overview, settings, planRows, subscriptions, events, audit, owners] = await Promise.all([
    db.rpc("platform_store_overview").then(check),
    all<Row<"store_settings">>((a, b) => db.from("store_settings").select("*").range(a, b)),
    db.from("subscription_plans").select("*").order("price_monthly").then(check),
    all<Row<"subscriptions">>((a, b) => db.from("subscriptions").select("*").range(a, b)),
    all<Row<"subscription_events">>((a, b) => db.from("subscription_events").select("*").order("created_at").range(a, b)),
    all<Row<"platform_audit_events">>((a, b) => db.from("platform_audit_events").select("*").order("created_at", { ascending: false }).range(a, b), 2000),
    all<Row<"store_members">>((a, b) => db.from("store_members").select("*").eq("role", "OWNER").range(a, b)),
  ])
  const cfg = new Map(settings.map((s) => [s.store_id, s]))
  const ownerByStore = new Map(owners.map((o) => [o.store_id, o.user_id]))
  const actorIds = [...new Set([...owners.map((o) => o.user_id), ...audit.map((a) => a.actor_id).filter((x): x is string => Boolean(x))])]
  const profiles = actorIds.length ? check(await db.from("user_profiles").select("id, full_name, email").in("id", actorIds)) ?? [] : []
  const nameOf = new Map(profiles.map((p) => [p.id, p.full_name || p.email]))
  const eventsBySubscription = groupBy(events, (e) => e.subscription_id)

  return {
    ...emptyDatabase(),
    stores: (overview ?? []).map((o) => toStore(
      { id: o.store_id, slug: o.slug, name: o.name, status: o.status, currency: "COP", plan_id: o.plan_id, created_at: o.created_at },
      cfg.get(o.store_id),
      {
        ownerName: nameOf.get(ownerByStore.get(o.store_id) ?? "") ?? "",
        metrics: { monthlyGMV: Number(o.gmv_30d), orders30d: Number(o.orders_30d), activeProducts: Number(o.active_products), users: Number(o.users) },
      },
    )),
    plans: (planRows ?? []).map(toPlan),
    subscriptions: subscriptions.map((s): Subscription => ({
      id: s.id, storeId: s.store_id, planId: s.plan_id as PlanId, status: s.status, startedAt: s.started_at,
      currentPeriodEnd: s.current_period_end, amount: Number(s.amount),
      events: (eventsBySubscription.get(s.id) ?? []).map((e) => ({ date: e.created_at, description: e.description })),
    })),
    platformAudit: audit.map((a): PlatformAuditEvent => ({
      id: String(a.id), storeId: a.store_id, date: a.created_at, actor: nameOf.get(a.actor_id ?? "") ?? "Plataforma",
      action: (["store_suspended", "store_activated", "support_access_requested"].includes(a.action) ? a.action : "store_activated") as PlatformAuditEvent["action"],
      reason: a.reason,
    })),
  }
}
