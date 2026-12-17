"use client"

import { useMemo } from "react"
import Link from "next/link"
import { AlertTriangle, Bell, ClipboardList } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useCollection } from "@/stores/demo-store"
import { stockLevel } from "@/modules/inventory/domain/stock"
import { formatMoney } from "@/lib/format"

export function Notifications() {
  const orders = useCollection("orders")
  const variants = useCollection("variants")
  const products = useCollection("products")

  const items = useMemo(() => {
    const pending = orders
      .filter((o) => o.status === "pending")
      .map((o) => ({ id: o.id, icon: ClipboardList, title: `Pedido ${o.number} por confirmar`, detail: formatMoney(o.total), href: `/orders/${o.id}` }))
    const out = variants
      .filter((v) => stockLevel(v) === "out" && products.find((p) => p.id === v.productId)?.status === "active")
      .slice(0, 4)
      .map((v) => ({ id: v.id, icon: AlertTriangle, title: `Agotado: ${products.find((p) => p.id === v.productId)?.name}`, detail: `${v.color} · ${v.size}`, href: `/inventory?level=out` }))
    return [...pending, ...out]
  }, [orders, variants, products])

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notificaciones (${items.length})`}>
          <Bell />
          {items.length > 0 ? <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger ring-2 ring-background" /> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <p className="text-sm font-medium">Notificaciones</p>
          <span className="text-xs text-muted-foreground">{items.length} pendientes</span>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1">
          {items.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted-foreground">Todo al día.</li> : null}
          {items.map((item) => (
            <li key={item.id}>
              <Link href={item.href} className="flex gap-3 rounded-md px-2 py-2 hover:bg-muted">
                <item.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{item.title}</span>
                  <span className="block text-xs text-muted-foreground">{item.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
