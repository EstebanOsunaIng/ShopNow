import type {
  MovementType,
  OrderStatus,
  PaymentMethod,
  ProductStatus,
  PurchaseStatus,
  RoleId,
  SaleStatus,
  StoreStatus,
  SubscriptionStatus,
} from "@/types/domain"

/** Semantic tone used by <StatusBadge>. */
export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "primary"

interface LabelDef {
  label: string
  tone: Tone
}

export const ORDER_STATUS: Record<OrderStatus, LabelDef & { description: string }> = {
  pending: { label: "Pendiente de confirmación", tone: "warning", description: "El cliente envió el pedido. Revisa disponibilidad y forma de pago." },
  confirmed: { label: "Confirmado", tone: "info", description: "La tienda confirmó el pedido y comprometió las existencias." },
  preparing: { label: "En preparación", tone: "primary", description: "Se están alistando y empacando las prendas." },
  ready: { label: "Listo para entregar", tone: "primary", description: "Disponible para recoger o despachar." },
  shipped: { label: "Enviado", tone: "info", description: "El pedido salió con la transportadora o mensajero." },
  delivered: { label: "Entregado", tone: "success", description: "El cliente recibió el pedido." },
  cancelled: { label: "Cancelado", tone: "danger", description: "El pedido fue cancelado y la reserva liberada." },
}

/** Allowed forward transitions for the demo order workflow. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
}

export const ORDER_FLOW: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "shipped", "delivered"]

export const SALE_STATUS: Record<SaleStatus, LabelDef> = {
  completed: { label: "Completada", tone: "success" },
  voided: { label: "Anulada", tone: "danger" },
  partially_returned: { label: "Devolución parcial", tone: "warning" },
  returned: { label: "Devuelta", tone: "neutral" },
}

export const PURCHASE_STATUS: Record<PurchaseStatus, LabelDef> = {
  draft: { label: "Borrador", tone: "neutral" },
  ordered: { label: "Ordenada", tone: "info" },
  partial: { label: "Recepción parcial", tone: "warning" },
  received: { label: "Recibida", tone: "success" },
  cancelled: { label: "Cancelada", tone: "danger" },
}

export const PRODUCT_STATUS: Record<ProductStatus, LabelDef> = {
  active: { label: "Activo", tone: "success" },
  inactive: { label: "Inactivo", tone: "neutral" },
}

export const STORE_STATUS: Record<StoreStatus, LabelDef> = {
  active: { label: "Activa", tone: "success" },
  trial: { label: "En prueba", tone: "info" },
  suspended: { label: "Suspendida", tone: "danger" },
}

export const SUBSCRIPTION_STATUS: Record<SubscriptionStatus, LabelDef> = {
  active: { label: "Al día", tone: "success" },
  trialing: { label: "Periodo de prueba", tone: "info" },
  past_due: { label: "Pago vencido", tone: "warning" },
  canceled: { label: "Cancelada", tone: "neutral" },
}

export const PAYMENT_METHOD: Record<PaymentMethod, { label: string }> = {
  cash: { label: "Efectivo" },
  card: { label: "Tarjeta" },
  transfer: { label: "Transferencia" },
  nequi: { label: "Nequi" },
}

export const MOVEMENT_TYPE: Record<MovementType, LabelDef & { short: string }> = {
  entry: { label: "Entrada", short: "Entrada", tone: "success" },
  purchase: { label: "Recepción de compra", short: "Compra", tone: "success" },
  exit: { label: "Salida", short: "Salida", tone: "warning" },
  sale: { label: "Venta", short: "Venta", tone: "info" },
  return: { label: "Devolución", short: "Devolución", tone: "primary" },
  adjustment: { label: "Ajuste", short: "Ajuste", tone: "neutral" },
  damage: { label: "Pérdida / daño", short: "Daño", tone: "danger" },
}

export const ROLE: Record<RoleId, { label: string; description: string }> = {
  OWNER: { label: "Propietario", description: "Control total de la tienda, usuarios, reportes y configuración." },
  ADMIN: { label: "Administrador", description: "Gestiona productos, inventario, compras, ventas y clientes." },
  SELLER: { label: "Vendedor", description: "Registra ventas, consulta productos y clientes y opera la caja." },
}
