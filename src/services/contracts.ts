import type { Category, Customer, Order, OrderStatus, Product, Purchase, RoleId, Sale, SaleReturn, StoreStatus, StoreUser, Supplier } from "@/types/domain"
import type {
  CreatePurchaseInput,
  CreateReturnInput,
  CreateSaleInput,
  ManualMovementInput,
  PlaceOrderInput,
  ProductInput,
} from "./mock/commerce"
import type { CustomerInput, StoreProfileInput, SupplierInput } from "./mock/admin"
import type { IntakePlan, IntakeResult } from "@/modules/inventory/domain/garment-intake"

/**
 * Service contracts used by the UI. The mock adapter (services/index.ts)
 * implements them against the in-memory dataset; a Supabase adapter will
 * implement the same signatures (RPCs / queries under RLS) in the backend phase.
 */
export interface ProductService {
  save(input: ProductInput, productId: string | null): Promise<Product>
  setStatus(productId: string, status: Product["status"]): Promise<void>
  /** Adds photos (prepared and uploaded in order) and removes photos by image id. */
  updatePhotos(productId: string, changes: { add: Blob[]; remove: string[] }): Promise<void>
}

export interface CategoryService {
  create(name: string): Promise<Category>
}

export interface InventoryService {
  registerMovement(input: ManualMovementInput): Promise<number>
  /**
   * Garment intake (single form or Excel): runs each plan independently, so one
   * failing garment does not stop the rest, and reports a result per garment.
   * Data is reloaded once at the end.
   */
  intakeGarments(plans: IntakePlan[], onProgress?: (done: number) => void): Promise<IntakeResult[]>
}

export interface SalesService {
  create(input: CreateSaleInput): Promise<Sale>
  void(saleId: string, reason: string): Promise<Sale>
  createReturn(input: Omit<CreateReturnInput, "userId">): Promise<SaleReturn>
}

export interface CashService {
  open(amount: number): Promise<void>
  addMovement(input: { type: "income" | "expense"; amount: number; concept: string }): Promise<void>
  close(counted: number): Promise<void>
}

export interface OrderService {
  transition(orderId: string, to: OrderStatus, note: string): Promise<Order>
  place(input: PlaceOrderInput): Promise<Order>
}

export interface PurchaseService {
  create(input: CreatePurchaseInput): Promise<Purchase>
  receive(purchaseId: string, quantities: Record<string, number>, note: string): Promise<Purchase>
  setStatus(purchaseId: string, status: "ordered" | "cancelled"): Promise<void>
  saveSupplier(input: SupplierInput, id: string | null): Promise<Supplier>
}

export interface CustomerService {
  save(input: CustomerInput, id: string | null): Promise<Customer>
}

export interface SettingsService {
  updateStore(input: StoreProfileInput): Promise<void>
  inviteUser(input: { name: string; email: string; role: RoleId }): Promise<StoreUser>
  updateUser(id: string, changes: Partial<Pick<StoreUser, "role" | "status">>): Promise<void>
}

export interface PlatformService {
  setStoreStatus(storeId: string, status: StoreStatus, reason: string): Promise<void>
}

export interface Services {
  products: ProductService
  categories: CategoryService
  inventory: InventoryService
  sales: SalesService
  cash: CashService
  orders: OrderService
  purchases: PurchaseService
  customers: CustomerService
  settings: SettingsService
  platform: PlatformService
}
