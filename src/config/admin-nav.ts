import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
} from "lucide-react"

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** Extra path prefixes that should mark this item as active */
  match?: string[]
  children?: { label: string; href: string }[]
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export const ADMIN_NAV: NavGroup[] = [
  {
    label: "General",
    items: [{ label: "Resumen", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Vender",
    items: [
      { label: "Punto de venta", href: "/sales/pos", icon: ShoppingCart },
      {
        label: "Ventas",
        href: "/sales",
        icon: Receipt,
        children: [
          { label: "Historial", href: "/sales" },
          { label: "Devoluciones", href: "/sales/returns" },
        ],
      },
      { label: "Caja", href: "/cash-register", icon: Wallet },
      {
        label: "Pedidos",
        href: "/orders",
        icon: ClipboardList,
        children: [
          { label: "Todos los pedidos", href: "/orders" },
          { label: "Seguimiento", href: "/orders/tracking" },
        ],
      },
      { label: "Clientes", href: "/customers", icon: Users },
    ],
  },
  {
    label: "Catálogo",
    items: [
      { label: "Productos", href: "/products", icon: Package },
      {
        label: "Inventario",
        href: "/inventory",
        icon: Boxes,
        children: [
          { label: "Existencias", href: "/inventory" },
          { label: "Ingreso de prendas", href: "/inventory/intake" },
          { label: "Entradas", href: "/inventory/entries" },
          { label: "Salidas", href: "/inventory/exits" },
          { label: "Ajustes", href: "/inventory/adjustments" },
          { label: "Movimientos", href: "/inventory/movements" },
        ],
      },
      {
        label: "Compras",
        href: "/purchases",
        icon: Truck,
        match: ["/suppliers"],
        children: [
          { label: "Órdenes de compra", href: "/purchases" },
          { label: "Proveedores", href: "/suppliers" },
        ],
      },
    ],
  },
  {
    label: "Análisis",
    items: [
      {
        label: "Reportes",
        href: "/reports",
        icon: BarChart3,
        children: [
          { label: "Resumen", href: "/reports" },
          { label: "Ventas", href: "/reports/sales" },
          { label: "Productos", href: "/reports/products" },
          { label: "Inventario", href: "/reports/inventory" },
        ],
      },
      {
        label: "Configuración",
        href: "/settings",
        icon: Settings,
        children: [
          { label: "Negocio", href: "/settings" },
          { label: "Usuarios", href: "/settings/users" },
          { label: "Roles y permisos", href: "/settings/roles" },
          { label: "Preferencias", href: "/settings/preferences" },
        ],
      },
    ],
  },
]

/** Exact-ish matching: "/sales" must not light up for "/sales/pos". */
export function isActive(pathname: string, href: string, siblings: string[] = []): boolean {
  if (pathname === href) return true
  if (!pathname.startsWith(`${href}/`)) return false
  // A more specific sibling link wins
  return !siblings.some((other) => other !== href && other.startsWith(href) && (pathname === other || pathname.startsWith(`${other}/`)))
}
