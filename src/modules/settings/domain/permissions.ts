import type { RoleId } from "@/types/domain"

/**
 * Visual permission matrix for the prototype. In the backend phase these map
 * to `roles`/`permissions` tables and are enforced server-side + RLS.
 */
export type Access = "full" | "limited" | "none"

export interface PermissionRow {
  module: string
  description: string
  access: Record<RoleId, Access>
  note?: string
}

export const PERMISSIONS: PermissionRow[] = [
  { module: "Resumen y reportes", description: "Indicadores, utilidad bruta y exportaciones", access: { OWNER: "full", ADMIN: "full", SELLER: "limited" }, note: "Vendedor: solo ventas del día" },
  { module: "Productos", description: "Crear, editar precios y activar/desactivar", access: { OWNER: "full", ADMIN: "full", SELLER: "limited" }, note: "Vendedor: solo consulta" },
  { module: "Inventario", description: "Entradas, salidas y ajustes", access: { OWNER: "full", ADMIN: "full", SELLER: "none" } },
  { module: "Compras y proveedores", description: "Órdenes de compra y recepción", access: { OWNER: "full", ADMIN: "full", SELLER: "none" } },
  { module: "Punto de venta", description: "Registrar ventas", access: { OWNER: "full", ADMIN: "full", SELLER: "full" } },
  { module: "Descuentos", description: "Aplicar descuentos en ventas", access: { OWNER: "full", ADMIN: "full", SELLER: "limited" }, note: "Vendedor: hasta 10 %" },
  { module: "Anulaciones y devoluciones", description: "Anular ventas y registrar devoluciones", access: { OWNER: "full", ADMIN: "full", SELLER: "none" } },
  { module: "Caja", description: "Apertura, movimientos y cierre", access: { OWNER: "full", ADMIN: "full", SELLER: "limited" }, note: "Vendedor: su propio turno" },
  { module: "Clientes", description: "Datos de contacto e historial", access: { OWNER: "full", ADMIN: "full", SELLER: "limited" }, note: "Vendedor: datos personales parcialmente ocultos" },
  { module: "Pedidos en línea", description: "Confirmar, preparar y despachar", access: { OWNER: "full", ADMIN: "full", SELLER: "limited" }, note: "Vendedor: no puede cancelar" },
  { module: "Configuración y usuarios", description: "Datos del negocio, usuarios y roles", access: { OWNER: "full", ADMIN: "limited", SELLER: "none" }, note: "Administrador: sin cambios de propietario ni plan" },
]
