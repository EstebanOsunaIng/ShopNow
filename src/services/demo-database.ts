import type {
  ActivityEvent,
  CashSession,
  Category,
  Customer,
  InventoryMovement,
  Order,
  Plan,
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

/**
 * Shape of the in-memory dataset used during the mockup phase.
 * In the backend phase each collection maps to a Supabase table
 * (see docs/data-model.md) filtered by store_id under RLS.
 */
export interface DemoDatabase {
  stores: Store[]
  plans: Plan[]
  subscriptions: Subscription[]
  users: StoreUser[]
  categories: Category[]
  products: Product[]
  variants: Variant[]
  movements: InventoryMovement[]
  suppliers: Supplier[]
  purchases: Purchase[]
  customers: Customer[]
  sales: Sale[]
  returns: SaleReturn[]
  orders: Order[]
  cashSessions: CashSession[]
  activity: ActivityEvent[]
  platformAudit: PlatformAuditEvent[]
}
