import type { Category, Customer, PlatformAuditEvent, RoleId, Store, StoreStatus, StoreUser, Supplier } from "@/types/domain"
import type { DemoDatabase } from "@/services/demo-database"
import type { MutationResult } from "./commerce"
import { demoId, nowIso } from "@/lib/demo-clock"
import { DomainError } from "@/lib/errors"
import { initials } from "@/lib/format"
import { PLATFORM_ACTOR } from "@/mocks/platform"

export type CustomerInput = Pick<Customer, "name" | "email" | "phone" | "city" | "document" | "notes"> & { preferredSize?: string }

export function saveCustomer(db: DemoDatabase, input: CustomerInput, id: string | null): MutationResult<Customer> {
  const email = input.email.trim().toLowerCase()
  if (db.customers.some((c) => c.email.toLowerCase() === email && c.id !== id)) throw new DomainError("Ya existe un cliente con ese correo.")
  if (id) {
    const current = db.customers.find((c) => c.id === id)
    if (!current) throw new DomainError("El cliente no existe.")
    const updated = { ...current, ...input, email }
    return { patch: { customers: db.customers.map((c) => (c.id === id ? updated : c)) }, result: updated }
  }
  const customer: Customer = { id: demoId("cus"), storeId: db.stores[0].id, ...input, email, createdAt: nowIso(), tags: ["Nueva"] }
  return { patch: { customers: [...db.customers, customer] }, result: customer }
}

export type SupplierInput = Omit<Supplier, "id" | "storeId" | "status">

export function saveSupplier(db: DemoDatabase, input: SupplierInput, id: string | null): MutationResult<Supplier> {
  if (id) {
    const current = db.suppliers.find((s) => s.id === id)
    if (!current) throw new DomainError("El proveedor no existe.")
    const updated = { ...current, ...input }
    return { patch: { suppliers: db.suppliers.map((s) => (s.id === id ? updated : s)) }, result: updated }
  }
  const supplier: Supplier = { id: demoId("sup"), storeId: db.stores[0].id, status: "active", ...input }
  return { patch: { suppliers: [...db.suppliers, supplier] }, result: supplier }
}

export function inviteUser(db: DemoDatabase, input: { name: string; email: string; role: RoleId }): MutationResult<StoreUser> {
  const email = input.email.trim().toLowerCase()
  if (db.users.some((u) => u.email.toLowerCase() === email)) throw new DomainError("Ese correo ya pertenece a un usuario de la tienda.")
  const plan = db.plans.find((p) => p.id === db.stores[0].planId)
  if (plan && db.users.filter((u) => u.status !== "disabled").length >= plan.limits.users) {
    throw new DomainError(`Tu plan ${plan.name} permite ${plan.limits.users} usuarios.`)
  }
  const user: StoreUser = { id: demoId("usr"), storeId: db.stores[0].id, name: input.name, email, role: input.role, status: "invited", lastActiveAt: nowIso(), initials: initials(input.name) }
  return { patch: { users: [...db.users, user] }, result: user }
}

export function updateUser(db: DemoDatabase, id: string, changes: Partial<Pick<StoreUser, "role" | "status">>): MutationResult<null> {
  const user = db.users.find((u) => u.id === id)
  if (!user) throw new DomainError("El usuario no existe.")
  if (user.role === "OWNER" && (changes.role && changes.role !== "OWNER" || changes.status === "disabled")) {
    throw new DomainError("La tienda debe conservar al menos un propietario activo.")
  }
  return { patch: { users: db.users.map((u) => (u.id === id ? { ...u, ...changes } : u)) }, result: null }
}

export type StoreProfileInput = Pick<Store, "name" | "tagline" | "description" | "city" | "address" | "phone" | "email" | "whatsapp" | "taxId" | "brandColor">

export function updateStoreProfile(db: DemoDatabase, storeId: string, input: StoreProfileInput): MutationResult<null> {
  return { patch: { stores: db.stores.map((s) => (s.id === storeId ? { ...s, ...input } : s)) }, result: null }
}

export function setStoreStatus(db: DemoDatabase, storeId: string, status: StoreStatus, reason: string): MutationResult<null> {
  const store = db.stores.find((s) => s.id === storeId)
  if (!store) throw new DomainError("La tienda no existe.")
  if (store.status === status) throw new DomainError("La tienda ya tiene ese estado.")
  if (status === "suspended" && reason.trim().length < 5) throw new DomainError("Indica el motivo de la suspensión.")
  const event: PlatformAuditEvent = {
    id: demoId("aud"),
    storeId,
    date: nowIso(),
    actor: PLATFORM_ACTOR,
    action: status === "suspended" ? "store_suspended" : "store_activated",
    reason: reason.trim() || "Reactivación sin observaciones.",
  }
  return {
    patch: {
      stores: db.stores.map((s) => (s.id === storeId ? { ...s, status } : s)),
      platformAudit: [event, ...db.platformAudit],
    },
    result: null,
  }
}

export function categorySlug(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)
}

export function createCategory(db: DemoDatabase, name: string): MutationResult<Category> {
  const clean = name.trim()
  const slug = categorySlug(clean)
  if (!clean || !slug) throw new DomainError("Escribe el nombre de la categoría.")
  if (db.categories.some((c) => c.slug === slug)) throw new DomainError("Ya existe una categoría con ese nombre.")
  const category: Category = { id: demoId("cat"), storeId: db.stores[0].id, name: clean, slug, description: "" }
  return { patch: { categories: [...db.categories, category] }, result: category }
}
