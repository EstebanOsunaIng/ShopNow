"use client"

import Link from "next/link"
import { ChevronRight, Plus } from "lucide-react"
import { StoreMonogram } from "@/components/shared/brand"
import { StatusBadge } from "@/components/shared/status-badge"
import { useCollection } from "@/stores/demo-store"
import { ROLE, STORE_STATUS } from "@/config/labels"
import { toast } from "sonner"
import { isBackendEnabled } from "@/lib/supabase/client"
import { BackendStorePicker } from "./backend-store-picker"

/** A user can belong to several stores (memberships). Demo: one real + one read-only membership. */
export function StorePicker() {
  if (isBackendEnabled) return <BackendStorePicker />
  return <DemoStorePicker />
}

function DemoStorePicker() {
  const stores = useCollection("stores")
  const memberships = [
    { store: stores[0], role: "OWNER" as const, enabled: true },
    { store: stores.find((s) => s.id === "store_mar_de_lino") ?? stores[2], role: "ADMIN" as const, enabled: false },
  ]
  return (
    <div>
      <h1 className="font-display text-3xl font-medium tracking-tight">Elige una tienda</h1>
      <p className="mt-1 text-sm text-muted-foreground">Tu cuenta tiene acceso a estas tiendas.</p>
      <ul className="mt-6 space-y-2">
        {memberships.map(({ store, role, enabled }) => (
          <li key={store.id}>
            {enabled ? (
              <Link href="/dashboard" className="flex items-center gap-3 rounded-lg border bg-card p-3 shadow-xs transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                <StoreMonogram name={store.name} color={store.brandColor} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{store.name}</span>
                  <span className="block text-xs text-muted-foreground">{store.city} · {ROLE[role].label}</span>
                </span>
                <StatusBadge tone={STORE_STATUS[store.status].tone}>{STORE_STATUS[store.status].label}</StatusBadge>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => toast.info("En el prototipo solo la tienda Casa Olivo tiene datos de demostración.")}
                className="flex w-full items-center gap-3 rounded-lg border border-dashed bg-card p-3 text-left opacity-80 hover:bg-muted/40"
              >
                <StoreMonogram name={store.name} color={store.brandColor} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{store.name}</span>
                  <span className="block text-xs text-muted-foreground">{store.city} · {ROLE[role].label}</span>
                </span>
                <StatusBadge tone={STORE_STATUS[store.status].tone}>{STORE_STATUS[store.status].label}</StatusBadge>
              </button>
            )}
          </li>
        ))}
      </ul>
      <Link href="/register" className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground hover:bg-muted/40 hover:text-foreground">
        <Plus className="size-4" aria-hidden /> Registrar otra tienda
      </Link>
    </div>
  )
}
