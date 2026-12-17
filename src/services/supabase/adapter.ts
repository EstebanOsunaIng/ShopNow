import type { Services } from "@/services/contracts"
import type { DemoDatabase } from "@/services/demo-database"
import type { Order, Product } from "@/types/domain"
import type { Json } from "@/lib/supabase/database.types"
import { supabase, supabaseAnon } from "@/lib/supabase/client"
import { useDemoStore } from "@/stores/demo-store"
import { DomainError } from "@/lib/errors"
import { PRODUCT_IMAGES_BUCKET } from "@/lib/supabase/config"
import { photoExtension, preparePhoto } from "@/lib/images"
import { INTAKE_REASON, type IntakePlan, type IntakeResult } from "@/modules/inventory/domain/garment-intake"
import type { ProductInput } from "@/services/mock/commerce"
import { categorySlug } from "@/services/mock/admin"
import { loadAdminDatabase, loadPlatformDatabase, loadStorefrontDatabase, memberIdByUser, toDomainError } from "./loader"

/**
 * Supabase adapter: same contracts as the mock adapter, but every operation
 * runs in the database (RPC with permission checks, or a direct write allowed
 * by RLS). After each operation the client cache is reloaded so all screens
 * show what the database actually saved.
 */

/** Unwraps a successful response; errors become DomainError (shown to the user as-is). */
function ok<R extends { data: unknown; error: { message: string; code?: string } | null }>(result: R): NonNullable<R["data"]> {
  const err = toDomainError(result.error)
  if (err) throw err
  return result.data as NonNullable<R["data"]>
}

const state = () => useDemoStore.getState()

function storeId(): string {
  const scope = state().scope ?? ""
  if (scope.startsWith("admin:")) return scope.slice("admin:".length)
  const id = state().db.stores[0]?.id
  if (!id) throw new DomainError("Selecciona una tienda primero.")
  return id
}

/** Reloads the cache for the current scope and returns the fresh dataset. */
export async function refresh(): Promise<DemoDatabase> {
  const { scope, load } = state()
  if (!scope) return state().db
  let db: DemoDatabase
  if (scope.startsWith("admin:")) db = await loadAdminDatabase(scope.slice("admin:".length))
  else if (scope.startsWith("shop:")) db = await loadStorefrontDatabase(scope.slice("shop:".length))
  else db = await loadPlatformDatabase()
  load(db, scope)
  return db
}

function find<T extends { id: string }>(rows: T[], id: string, missing: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new DomainError(missing)
  return row
}

/** Icon used by the garment placeholder, guessed from the category name. */
function glyphFor(categoryName: string): Product["glyph"] {
  const n = categoryName.toLowerCase()
  if (/vestido|falda/.test(n)) return "dress"
  if (/pantal|jean|short/.test(n)) return "pants"
  if (/chaqueta|abrigo|blazer|buzo/.test(n)) return "jacket"
  if (/bolso|cartera|accesorio/.test(n)) return "bag"
  if (/zapato|calzado|tenis/.test(n)) return "shoe"
  if (/gorra|sombrero/.test(n)) return "hat"
  return "shirt"
}

/** Creates or updates a product and its variants in one transaction (RPC save_product). */
async function saveProductRpc(store: string, input: ProductInput, productId: string | null): Promise<string> {
  const category = state().db.categories.find((c) => c.id === input.categoryId)
  const product: Record<string, Json> = {
    name: input.name, description: input.description, category_id: input.categoryId || null, sku: input.sku,
    price: input.price, cost: input.cost, status: input.status, featured: input.featured,
  }
  if (!productId) product.glyph = glyphFor(category?.name ?? "")
  return ok(await supabase().rpc("save_product", {
    p_store: store,
    p_product: product,
    p_variants: input.variants.map((v) => ({
      id: v.id ?? null, size: v.size, color: v.color, color_hex: v.colorHex, sku: v.sku, barcode: v.barcode,
      min_stock: v.minStock, initial_stock: v.initialStock ?? 0,
    })),
    p_product_id: productId ?? undefined,
  }))
}

/** Uploads a prepared photo to Storage and links it as the product's main image. */
async function attachPhoto(store: string, productId: string, name: string, photo: Blob, sortOrder = 0): Promise<void> {
  const path = `${store}/${productId}/${crypto.randomUUID()}.${photoExtension(photo)}`
  const upload = await supabase().storage.from(PRODUCT_IMAGES_BUCKET).upload(path, photo, { contentType: photo.type, cacheControl: "31536000", upsert: false })
  if (upload.error) throw new DomainError("No se pudo subir la foto. Revisa tu conexión e intenta de nuevo.")
  const linked = await supabase().from("product_images").insert({ store_id: store, product_id: productId, storage_path: path, alt: name, sort_order: sortOrder })
  if (linked.error) {
    await supabase().storage.from(PRODUCT_IMAGES_BUCKET).remove([path])
    ok(linked)
  }
}

/** One garment intake against the database. Throws DomainError on failure. */
async function runIntakePlan(store: string, plan: IntakePlan): Promise<IntakeResult> {
  // Prepare the photo first: an unreadable file should not leave a product half created.
  const photo = plan.photo ? await preparePhoto(plan.photo) : null
  let productId: string
  if (plan.kind === "create") {
    productId = await saveProductRpc(store, plan.product, null)
  } else {
    productId = plan.productId
    if (plan.product) await saveProductRpc(store, plan.product, productId)
    if (plan.entries.length > 0) {
      ok(await supabase().rpc("register_inventory_movement", {
        p_store: store, p_type: "entry", p_reason: INTAKE_REASON, p_note: "",
        p_lines: plan.entries.map((e) => ({ variant_id: e.variantId, quantity: e.quantity })),
      }))
    }
  }
  const result: IntakeResult = { key: plan.key, name: plan.name, ok: true, units: plan.units, productId }
  if (photo) {
    try {
      await attachPhoto(store, productId, plan.name, photo)
    } catch (error) {
      result.warning = `Las unidades se guardaron, pero la foto no: ${error instanceof DomainError ? error.message : "error inesperado."}`
    }
  }
  return result
}

/** Garments processed at the same time during a bulk upload. */
const INTAKE_CONCURRENCY = 3

export const supabaseServices: Services = {
  products: {
    async save(input, productId) {
      const store = storeId()
      const { db } = state()
      const keep = new Set(input.variants.map((v) => v.id).filter(Boolean))
      const removed = productId ? db.variants.filter((v) => v.productId === productId && !keep.has(v.id)) : []
      if (removed.some((v) => v.stock > 0)) throw new DomainError("No puedes eliminar variantes con existencias. Ajusta el inventario primero.")
      const id = await saveProductRpc(store, input, productId)
      if (removed.length > 0) {
        ok(await supabase().from("product_variants").update({ is_active: false }).in("id", removed.map((v) => v.id)).eq("store_id", store))
      }
      const fresh = await refresh()
      return find(fresh.products, id, "El producto no se encontró después de guardarlo.")
    },
    async setStatus(productId, status) {
      ok(await supabase().from("products").update({ status }).eq("id", productId).eq("store_id", storeId()))
      await refresh()
    },
    async updatePhotos(productId, changes) {
      const store = storeId()
      const product = find(state().db.products, productId, "El producto no existe.")
      try {
        const removed = product.images.filter((img) => changes.remove.includes(img.id) && img.storagePath)
        if (removed.length > 0) {
          ok(await supabase().from("product_images").delete().in("id", removed.map((img) => img.id)).eq("store_id", store))
          // The row is what the app shows; a leftover file is harmless, so a failed file delete is not an error.
          await supabase().storage.from(PRODUCT_IMAGES_BUCKET).remove(removed.map((img) => img.storagePath!))
        }
        let order = product.images.filter((img) => img.url && !changes.remove.includes(img.id)).length
        for (const file of changes.add) {
          await attachPhoto(store, productId, product.name, await preparePhoto(file), order++)
        }
      } finally {
        await refresh()
      }
    },
  },

  categories: {
    async create(name) {
      const clean = name.trim()
      const slug = categorySlug(clean)
      if (!clean || !slug) throw new DomainError("Escribe el nombre de la categoría.")
      const store = storeId()
      const saved = ok(await supabase().from("categories").insert({ store_id: store, name: clean, slug, sort_order: state().db.categories.length }).select("id").single())
      const fresh = await refresh()
      return find(fresh.categories, saved.id, "La categoría no se encontró después de crearla.")
    },
  },

  inventory: {
    async registerMovement(input) {
      const count = ok(await supabase().rpc("register_inventory_movement", {
        p_store: storeId(), p_type: input.type, p_reason: input.reason, p_note: input.note,
        p_lines: input.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
      }))
      await refresh()
      return count
    },
    async intakeGarments(plans, onProgress) {
      const store = storeId()
      const results: IntakeResult[] = new Array(plans.length)
      let next = 0
      let done = 0
      async function worker() {
        while (next < plans.length) {
          const index = next++
          const plan = plans[index]
          try {
            results[index] = await runIntakePlan(store, plan)
          } catch (error) {
            if (!(error instanceof DomainError)) console.error(error)
            results[index] = {
              key: plan.key, name: plan.name, ok: false, units: plan.units,
              error: error instanceof DomainError ? error.message : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.",
            }
          }
          onProgress?.(++done)
        }
      }
      try {
        await Promise.all(Array.from({ length: Math.min(INTAKE_CONCURRENCY, plans.length) }, worker))
      } finally {
        await refresh()
      }
      return results
    },
  },

  sales: {
    async create(input) {
      const id = ok(await supabase().rpc("create_sale", {
        p_store: storeId(),
        p_lines: input.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
        p_payment_method: input.paymentMethod,
        p_customer: input.customerId ?? undefined,
        p_discount_percent: input.discountPercent,
        p_cash_received: input.cashReceived ?? undefined,
      }))
      const fresh = await refresh()
      return find(fresh.sales, id, "La venta no se encontró después de registrarla.")
    },
    async void(saleId, reason) {
      ok(await supabase().rpc("void_sale", { p_sale: saleId, p_reason: reason }))
      const fresh = await refresh()
      return find(fresh.sales, saleId, "La venta no existe.")
    },
    async createReturn(input) {
      const id = ok(await supabase().rpc("create_return", {
        p_sale: input.saleId, p_reason: input.reason, p_refund_method: input.refundMethod,
        p_items: input.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity, condition: i.condition })),
      }))
      const fresh = await refresh()
      return find(fresh.returns, id, "La devolución no se encontró después de registrarla.")
    },
  },

  cash: {
    async open(amount) {
      ok(await supabase().rpc("open_cash_session", { p_store: storeId(), p_amount: amount }))
      await refresh()
    },
    async addMovement(input) {
      ok(await supabase().rpc("add_cash_movement", { p_store: storeId(), p_type: input.type, p_amount: input.amount, p_concept: input.concept }))
      await refresh()
    },
    async close(counted) {
      ok(await supabase().rpc("close_cash_session", { p_store: storeId(), p_counted: counted }))
      await refresh()
    },
  },

  orders: {
    async transition(orderId, to, note) {
      ok(await supabase().rpc("transition_order", { p_order: orderId, p_to: to, p_note: note }))
      const fresh = await refresh()
      return find(fresh.orders, orderId, "El pedido no existe.")
    },
    async place(input) {
      const { db } = state()
      const store = db.stores.find((s) => s.id === input.storeId)
      if (!store) throw new DomainError("La tienda no existe.")
      const placed = ok(await supabaseAnon().rpc("place_order", {
        p_store_slug: store.slug,
        p_customer: input.customer,
        p_lines: input.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
        p_delivery_method: input.deliveryMethod,
        p_address: input.address,
        p_payment_method: input.paymentMethod,
        p_notes: input.notes,
      })) as { order_id: string; number: string; total: number }
      const items = input.lines.map((l) => {
        const variant = db.variants.find((v) => v.id === l.variantId)
        const product = variant && db.products.find((p) => p.id === variant.productId)
        return {
          variantId: l.variantId, productId: product?.id ?? "", productName: product?.name ?? "Producto",
          variantLabel: variant ? `${variant.size} / ${variant.color}` : "", unitPrice: product?.price ?? 0, quantity: l.quantity,
        }
      })
      const subtotal = items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0)
      const total = Number(placed.total)
      const date = new Date().toISOString()
      const order: Order = {
        id: placed.order_id, storeId: store.id, number: placed.number, customerId: "", date, items, subtotal,
        shipping: Math.max(0, total - subtotal), total, status: "pending", deliveryMethod: input.deliveryMethod,
        address: input.address, paymentMethod: input.paymentMethod, notes: input.notes, history: [{ status: "pending", date, note: "Pedido recibido" }],
      }
      await refresh()
      return order
    },
  },

  purchases: {
    async create(input) {
      const id = ok(await supabase().rpc("create_purchase", {
        p_store: storeId(), p_supplier: input.supplierId, p_expected_at: input.expectedAt.slice(0, 10), p_notes: input.notes, p_send: input.send,
        p_items: input.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity, unit_cost: l.unitCost })),
      }))
      const fresh = await refresh()
      return find(fresh.purchases, id, "La orden de compra no se encontró después de crearla.")
    },
    async receive(purchaseId, quantities, note) {
      // The UI keys quantities by variant; the database expects purchase item ids.
      const items = ok(await supabase().from("purchase_items").select("id, variant_id").eq("purchase_id", purchaseId)) ?? []
      const byItem: Record<string, number> = {}
      for (const item of items) {
        const qty = Math.floor(quantities[item.variant_id] ?? 0)
        if (qty > 0) byItem[item.id] = qty
      }
      if (Object.keys(byItem).length === 0) throw new DomainError("Ingresa al menos una cantidad recibida.")
      ok(await supabase().rpc("receive_purchase", { p_purchase: purchaseId, p_quantities: byItem, p_note: note }))
      const fresh = await refresh()
      return find(fresh.purchases, purchaseId, "La orden de compra no existe.")
    },
    async setStatus(purchaseId, status) {
      ok(await supabase().rpc("set_purchase_status", { p_purchase: purchaseId, p_status: status }))
      await refresh()
    },
    async saveSupplier(input, id) {
      const row = {
        name: input.name, contact_name: input.contactName, email: input.email, phone: input.phone, city: input.city,
        tax_id: input.taxId, categories: input.categories, lead_time_days: input.leadTimeDays,
      }
      const store = storeId()
      const saved = id
        ? ok(await supabase().from("suppliers").update(row).eq("id", id).eq("store_id", store).select("id").single())
        : ok(await supabase().from("suppliers").insert({ ...row, store_id: store }).select("id").single())
      const fresh = await refresh()
      return find(fresh.suppliers, saved.id, "El proveedor no existe.")
    },
  },

  customers: {
    async save(input, id) {
      const row = {
        name: input.name, email: input.email.trim().toLowerCase(), phone: input.phone, city: input.city,
        document: input.document, notes: input.notes, preferred_size: input.preferredSize ?? "",
      }
      const store = storeId()
      const saved = id
        ? ok(await supabase().from("customers").update(row).eq("id", id).eq("store_id", store).select("id").single())
        : ok(await supabase().from("customers").insert({ ...row, store_id: store, tags: ["Nueva"] }).select("id").single())
      const fresh = await refresh()
      return find(fresh.customers, saved.id, "El cliente no existe.")
    },
  },

  settings: {
    async updateStore(input) {
      const store = storeId()
      ok(await supabase().from("stores").update({ name: input.name }).eq("id", store))
      ok(await supabase().from("store_settings").update({
        tagline: input.tagline, description: input.description, city: input.city, address: input.address, phone: input.phone,
        email: input.email, whatsapp: input.whatsapp, tax_id: input.taxId, brand_color: input.brandColor,
      }).eq("store_id", store))
      await refresh()
    },
    async inviteUser() {
      throw new DomainError("La invitación por correo estará disponible en la siguiente fase. Por ahora la persona debe registrarse y luego se le asigna el rol.")
    },
    async updateUser(id, changes) {
      const member = memberIdByUser.get(id)
      const current = state().db.users.find((u) => u.id === id)
      if (!member || !current) throw new DomainError("El usuario no pertenece a esta tienda.")
      ok(await supabase().rpc("update_store_member", {
        p_member: member, p_role: changes.role ?? current.role, p_status: changes.status ?? current.status,
      }))
      await refresh()
    },
  },

  platform: {
    async setStoreStatus(id, status, reason) {
      ok(await supabase().rpc("platform_set_store_status", { p_store: id, p_status: status, p_reason: reason }))
      await refresh()
    },
  },
}
