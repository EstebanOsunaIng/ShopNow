/**
 * Shared domain models.
 *
 * Every commercial entity carries a `storeId` to prepare the multi-tenant model.
 * In this prototype phase it is NOT a security boundary: real isolation will be
 * enforced in the backend (Supabase + PostgreSQL RLS) in a later phase.
 */

export type ID = string
export type StoreId = string
/** ISO-8601 date-time string */
export type ISODate = string

export interface TenantScoped {
  storeId: StoreId
}

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */

export type StoreStatus = "active" | "trial" | "suspended"
export type PlanId = "basic" | "growth" | "pro"

export interface Store {
  id: StoreId
  name: string
  slug: string
  tagline: string
  description: string
  city: string
  address: string
  phone: string
  email: string
  whatsapp: string
  ownerName: string
  taxId: string
  currency: "COP"
  status: StoreStatus
  planId: PlanId
  createdAt: ISODate
  /** Accent used by the public storefront */
  brandColor: string
  /** Home delivery fee (COP); the demo uses a fixed value */
  shippingFee?: number
  /** Platform-level aggregates shown to superadmin (no private commercial detail) */
  metrics: {
    monthlyGMV: number
    orders30d: number
    activeProducts: number
    users: number
  }
}

export interface Plan {
  id: PlanId
  name: string
  priceMonthly: number
  description: string
  limits: { users: number; products: number; storageGb: number }
  features: string[]
}

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled"

export interface Subscription extends TenantScoped {
  id: ID
  planId: PlanId
  status: SubscriptionStatus
  startedAt: ISODate
  currentPeriodEnd: ISODate
  amount: number
  events: { date: ISODate; description: string }[]
}

/* ------------------------------------------------------------------ */
/* Users and roles                                                     */
/* ------------------------------------------------------------------ */

/** Platform-level audit trail for SUPERADMIN actions (never store-private data). */
export interface PlatformAuditEvent {
  id: ID
  storeId: StoreId
  date: ISODate
  actor: string
  action: "store_suspended" | "store_activated" | "support_access_requested"
  reason: string
}

export type RoleId = "OWNER" | "ADMIN" | "SELLER"
export type PlatformRole = "SUPERADMIN"

export interface StoreUser extends TenantScoped {
  id: ID
  name: string
  email: string
  role: RoleId
  status: "active" | "invited" | "disabled"
  lastActiveAt: ISODate
  initials: string
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export interface Category extends TenantScoped {
  id: ID
  name: string
  slug: string
  description: string
}

export type ProductStatus = "active" | "inactive"

export interface ProductImage {
  id: ID
  /** Placeholder tone (hex) used by the visual placeholder renderer */
  tone: string
  label: string
  /** Real photo (Supabase Storage public URL or a local object URL in the demo) */
  url?: string
  /** Path inside the Storage bucket (backend only), used to delete the file. */
  storagePath?: string
}

export interface Product extends TenantScoped {
  id: ID
  name: string
  description: string
  categoryId: ID
  sku: string
  /** Sale price (COP, tax included) */
  price: number
  /** Purchase cost (COP) */
  cost: number
  status: ProductStatus
  images: ProductImage[]
  /** Lucide-based garment glyph used by placeholders */
  glyph: GarmentGlyph
  featured: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

export type GarmentGlyph = "shirt" | "dress" | "pants" | "jacket" | "bag" | "shoe" | "hat" | "accessory"

export interface Variant extends TenantScoped {
  id: ID
  productId: ID
  size: string
  color: string
  colorHex: string
  sku: string
  barcode: string
  stock: number
  minStock: number
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export type MovementType =
  | "entry"
  | "exit"
  | "adjustment"
  | "sale"
  | "return"
  | "purchase"
  | "damage"

export interface InventoryMovement extends TenantScoped {
  id: ID
  variantId: ID
  productId: ID
  type: MovementType
  /** Signed quantity: positive adds stock, negative removes it */
  quantity: number
  /** Stock after the movement was applied */
  balanceAfter: number
  reason: string
  note: string
  userId: ID
  date: ISODate
  /** Operation that originated the movement (sale, purchase, order...) */
  reference?: { kind: "sale" | "purchase" | "order" | "return" | "manual"; id: ID; label: string }
}

/* ------------------------------------------------------------------ */
/* Purchasing                                                          */
/* ------------------------------------------------------------------ */

export interface Supplier extends TenantScoped {
  id: ID
  name: string
  contactName: string
  email: string
  phone: string
  city: string
  taxId: string
  categories: string[]
  leadTimeDays: number
  status: "active" | "inactive"
}

export type PurchaseStatus = "draft" | "ordered" | "partial" | "received" | "cancelled"

export interface PurchaseItem {
  variantId: ID
  productId: ID
  productName: string
  variantLabel: string
  quantity: number
  received: number
  unitCost: number
}

export interface Purchase extends TenantScoped {
  id: ID
  number: string
  supplierId: ID
  status: PurchaseStatus
  createdAt: ISODate
  expectedAt: ISODate
  items: PurchaseItem[]
  notes: string
  receipts: { date: ISODate; userId: ID; units: number; note: string }[]
}

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

export interface Customer extends TenantScoped {
  id: ID
  name: string
  email: string
  phone: string
  city: string
  document: string
  createdAt: ISODate
  tags: string[]
  preferredSize?: string
  notes: string
}

/* ------------------------------------------------------------------ */
/* Sales                                                               */
/* ------------------------------------------------------------------ */

export type PaymentMethod = "cash" | "card" | "transfer" | "nequi"
export type SaleStatus = "completed" | "voided" | "partially_returned" | "returned"
export type SaleChannel = "pos" | "online"

/** Line snapshot: product name and price are frozen at sale time */
export interface SaleItem {
  variantId: ID
  productId: ID
  productName: string
  variantLabel: string
  sku: string
  unitPrice: number
  unitCost: number
  quantity: number
  /** Discount amount for the line (COP) */
  discount: number
}

export interface Sale extends TenantScoped {
  id: ID
  number: string
  date: ISODate
  customerId: ID | null
  sellerId: ID
  channel: SaleChannel
  items: SaleItem[]
  subtotal: number
  discount: number
  total: number
  paymentMethod: PaymentMethod
  status: SaleStatus
  discountAuthorizedBy?: ID
  orderId?: ID
}

export type ReturnCondition = "resellable" | "damaged"

export interface SaleReturn extends TenantScoped {
  id: ID
  number: string
  saleId: ID
  date: ISODate
  userId: ID
  items: { variantId: ID; productName: string; variantLabel: string; quantity: number; unitPrice: number; condition: ReturnCondition }[]
  reason: string
  amount: number
  refundMethod: PaymentMethod
}

/* ------------------------------------------------------------------ */
/* Cash register                                                       */
/* ------------------------------------------------------------------ */

export type CashMovementType = "opening" | "sale" | "income" | "expense" | "refund"

export interface CashMovement {
  id: ID
  type: CashMovementType
  amount: number
  concept: string
  date: ISODate
  userId: ID
  paymentMethod: PaymentMethod
}

export interface CashSession extends TenantScoped {
  id: ID
  register: string
  openedAt: ISODate
  closedAt: ISODate | null
  openedBy: ID
  closedBy?: ID
  openingAmount: number
  countedAmount?: number
  status: "open" | "closed"
  movements: CashMovement[]
}

/* ------------------------------------------------------------------ */
/* Online orders                                                       */
/* ------------------------------------------------------------------ */

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "shipped"
  | "delivered"
  | "cancelled"

export interface OrderItem {
  variantId: ID
  productId: ID
  productName: string
  variantLabel: string
  unitPrice: number
  quantity: number
}

export interface Order extends TenantScoped {
  id: ID
  number: string
  customerId: ID
  date: ISODate
  items: OrderItem[]
  subtotal: number
  shipping: number
  total: number
  status: OrderStatus
  deliveryMethod: "pickup" | "delivery"
  address: string
  paymentMethod: PaymentMethod
  notes: string
  history: { status: OrderStatus; date: ISODate; note: string; userId?: ID }[]
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */
/* ------------------------------------------------------------------ */

export type ActivityKind = "sale" | "order" | "inventory" | "product" | "purchase" | "cash" | "customer" | "settings"

export interface ActivityEvent extends TenantScoped {
  id: ID
  kind: ActivityKind
  title: string
  detail: string
  date: ISODate
  userId: ID | null
  href?: string
}
