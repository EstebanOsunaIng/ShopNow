"use client"

import { useState } from "react"
import Link from "next/link"
import { LogOut, Package } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/shared/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { useCollection } from "@/stores/demo-store"
import { useCartStore } from "@/stores/cart-store"
import { ORDER_FLOW, ORDER_STATUS } from "@/config/labels"
import { formatDate, formatMoney } from "@/lib/format"
import { useStorefront } from "./use-storefront"
import { cn } from "@/lib/utils"
import { isBackendEnabled } from "@/lib/supabase/client"
import { OrderTracking } from "./order-tracking"

export function StorefrontAccount({ slug }: { slug: string }) {
  if (isBackendEnabled) return <OrderTracking slug={slug} />
  return <DemoAccount slug={slug} />
}

/** Simulated customer area: "signs in" by e-mail lookup, no real authentication. */
function DemoAccount({ slug }: { slug: string }) {
  const { store } = useStorefront(slug)
  const customers = useCollection("customers")
  const orders = useCollection("orders")
  const sales = useCollection("sales")
  const email = useCartStore((s) => s.shoppers[slug])
  const setShopper = useCartStore((s) => s.setShopper)
  const [input, setInput] = useState("valentina.r@correo.example")
  const [error, setError] = useState<string | null>(null)
  if (!store) return null

  const customer = email ? customers.find((c) => c.storeId === store.id && c.email.toLowerCase() === email) : undefined

  if (!customer) {
    return (
      <div className="mx-auto max-w-sm px-4 py-16">
        <h1 className="font-display text-3xl font-semibold">Mi cuenta</h1>
        <p className="mt-2 text-sm text-foreground/75">Consulta tus pedidos con el correo que usaste al comprar.</p>
        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            const value = input.trim().toLowerCase()
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setError("Ingresa un correo válido."); return }
            if (!customers.some((c) => c.storeId === store.id && c.email.toLowerCase() === value)) { setError("No encontramos pedidos con ese correo."); return }
            setError(null)
            setShopper(slug, value)
          }}
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="acc-email">Correo</Label>
            <Input id="acc-email" type="email" value={input} onChange={(e) => setInput(e.target.value)} className="bg-card" aria-invalid={error ? true : undefined} aria-describedby="acc-error" />
            {error ? <p id="acc-error" role="alert" className="text-xs text-danger">{error}</p> : null}
          </div>
          <Button type="submit" className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">Continuar</Button>
          <p className="text-xs text-muted-foreground">Simulado: en producción recibirías un enlace de acceso en tu correo. Correo de ejemplo precargado.</p>
        </form>
      </div>
    )
  }

  const myOrders = orders.filter((o) => o.customerId === customer.id)
  const myPurchases = sales.filter((s) => s.customerId === customer.id && s.channel === "pos" && s.status !== "voided").slice(-5).reverse()

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Hola,</p>
          <h1 className="font-display text-3xl font-semibold">{customer.name}</h1>
          <p className="mt-1 text-sm text-foreground/75">{customer.email} · {customer.phone}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShopper(slug, undefined)}><LogOut /> Salir</Button>
      </div>

      <section className="mt-8" aria-labelledby="my-orders">
        <h2 id="my-orders" className="font-display text-xl font-semibold">Mis pedidos en línea</h2>
        {myOrders.length === 0 ? (
          <EmptyState icon={Package} title="Aún no tienes pedidos en línea" action={<Button asChild variant="outline"><Link href={`/shop/${slug}/catalog`}>Ir al catálogo</Link></Button>} />
        ) : (
          <ul className="mt-4 space-y-4">
            {myOrders.map((o) => {
              const steps = ORDER_FLOW.filter((s) => !(o.deliveryMethod === "pickup" && s === "shipped"))
              const reached = o.status === "cancelled" ? -1 : steps.indexOf(o.status)
              return (
                <li key={o.id} className="rounded-lg bg-card p-4 ring-1 ring-foreground/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><p className="font-medium">Pedido {o.number}</p><p className="text-xs text-muted-foreground">{formatDate(o.date)} · {formatMoney(o.total)}</p></div>
                    <StatusBadge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</StatusBadge>
                  </div>
                  <p className="mt-2 text-sm text-foreground/75">{o.items.map((i) => `${i.quantity} × ${i.productName} (${i.variantLabel})`).join(", ")}</p>
                  {o.status !== "cancelled" ? (
                    <ol className="mt-4 grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="Progreso del pedido">
                      {steps.map((s, i) => (
                        <li key={s} className="min-w-0">
                          <div className={cn("h-1.5 rounded-full", i <= reached ? "bg-[var(--brand)]" : "bg-foreground/10")} />
                          <p className={cn("mt-1 truncate text-[10px] sm:text-xs", i === reached ? "font-medium text-foreground" : "text-muted-foreground")}>{ORDER_STATUS[s].label}</p>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {myPurchases.length > 0 ? (
        <section className="mt-10" aria-labelledby="my-purchases">
          <h2 id="my-purchases" className="font-display text-xl font-semibold">Compras recientes en tienda</h2>
          <ul className="mt-4 divide-y divide-foreground/5 rounded-lg bg-card ring-1 ring-foreground/5">
            {myPurchases.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 p-4 text-sm">
                <span><span className="font-medium">{formatDate(s.date)}</span><span className="block text-muted-foreground">{s.items.map((i) => i.productName).join(", ")}</span></span>
                <span className="tabular shrink-0">{formatMoney(s.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
