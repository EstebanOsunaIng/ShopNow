"use client"

import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { Boxes, ClipboardList, Package, Receipt, Settings, Truck, User, Wallet } from "lucide-react"
import type { ActivityEvent, ActivityKind } from "@/types/domain"
import { useCollection } from "@/stores/demo-store"
import { formatDateTime, formatRelative } from "@/lib/format"
import { DEMO_NOW } from "@/lib/demo-clock"
import { EmptyState } from "@/components/shared/empty-state"
import { cn } from "@/lib/utils"

export const ACTIVITY_META: Record<ActivityKind, { icon: LucideIcon; label: string }> = {
  sale: { icon: Receipt, label: "Ventas" },
  order: { icon: ClipboardList, label: "Pedidos" },
  inventory: { icon: Boxes, label: "Inventario" },
  product: { icon: Package, label: "Productos" },
  purchase: { icon: Truck, label: "Compras" },
  cash: { icon: Wallet, label: "Caja" },
  customer: { icon: User, label: "Clientes" },
  settings: { icon: Settings, label: "Configuración" },
}

export function ActivityFeed({ events, compact = false }: { events: ActivityEvent[]; compact?: boolean }) {
  const users = useCollection("users")
  if (events.length === 0) return <EmptyState title="Sin actividad" description="No hay eventos para los filtros seleccionados." />
  return (
    <ol className="divide-y">
      {events.map((event) => {
        const meta = ACTIVITY_META[event.kind]
        const user = users.find((u) => u.id === event.userId)
        const content = (
          <>
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted">
              <meta.icon className="size-3.5 text-muted-foreground" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{event.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {event.detail}
                {!compact ? ` · ${user ? user.name : "Cliente / sistema"}` : ""}
              </span>
            </span>
            <time dateTime={event.date} className="shrink-0 text-xs text-muted-foreground" title={formatDateTime(event.date)}>
              {compact ? formatRelative(event.date, DEMO_NOW) : formatDateTime(event.date)}
            </time>
          </>
        )
        return (
          <li key={event.id}>
            {event.href ? (
              <Link href={event.href} className={cn("flex items-start gap-3 px-4 py-2.5 hover:bg-muted/50")}>{content}</Link>
            ) : (
              <div className="flex items-start gap-3 px-4 py-2.5">{content}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
