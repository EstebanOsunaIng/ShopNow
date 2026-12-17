"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/inventory", label: "Existencias" },
  { href: "/inventory/intake", label: "Ingreso de prendas" },
  { href: "/inventory/entries", label: "Entradas" },
  { href: "/inventory/exits", label: "Salidas" },
  { href: "/inventory/adjustments", label: "Ajustes" },
  { href: "/inventory/movements", label: "Movimientos" },
]

/** Secondary navigation shared by the inventory screens. */
export function InventoryTabs() {
  const pathname = usePathname()
  return (
    <nav aria-label="Secciones de inventario" className="mb-5 flex gap-1 overflow-x-auto border-b">
      {TABS.map((tab) => {
        const active = pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn("-mb-px border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground", active && "border-primary font-medium text-foreground")}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
