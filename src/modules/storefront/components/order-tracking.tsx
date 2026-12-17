"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { GarmentArt } from "@/components/shared/garment-art"
import { ORDER_STATUS } from "@/config/labels"
import { formatDateTime, formatMoney } from "@/lib/format"
import { supabaseAnon } from "@/lib/supabase/client"
import { productImageUrl } from "@/lib/supabase/config"
import type { OrderStatus } from "@/types/domain"

interface Tracked {
  number: string
  status: OrderStatus
  created_at: string
  total: number
  items: { product_name: string; variant_label: string; quantity: number; unit_price: number; image_path?: string | null }[] | null
  history: { status: OrderStatus; date: string }[] | null
}

/** Real backend: a shopper checks an order with its number and the e-mail used to buy (RPC track_order). */
export function OrderTracking({ slug }: { slug: string }) {
  const [number, setNumber] = useState("")
  const [email, setEmail] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [order, setOrder] = useState<Tracked | null>(null)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!number.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresa el número de pedido y un correo válido.")
      return
    }
    setPending(true)
    setError(null)
    const { data, error: rpcError } = await supabaseAnon().rpc("track_order", { p_store_slug: slug, p_number: number.trim(), p_email: email.trim() })
    setPending(false)
    if (rpcError) return setError("No pudimos consultar el pedido. Intenta de nuevo.")
    if (!data) return setError("No encontramos un pedido con esos datos.")
    setOrder(data as unknown as Tracked)
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl font-semibold">Mi pedido</h1>
      <p className="mt-2 text-sm text-foreground/75">Consulta el estado con el número de pedido y el correo que usaste al comprar.</p>
      <form className="mt-6 space-y-3" onSubmit={onSubmit} noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="trk-number">Número de pedido</Label>
          <Input id="trk-number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="P-0001" className="bg-card" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="trk-email">Correo</Label>
          <Input id="trk-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-card" aria-invalid={error ? true : undefined} aria-describedby="trk-error" />
        </div>
        {error ? <p id="trk-error" role="alert" className="text-xs text-danger">{error}</p> : null}
        <Button type="submit" className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null} Consultar
        </Button>
      </form>
      {order ? (
        <section className="mt-8 rounded-xl border bg-card p-4" aria-live="polite">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{order.number}</p>
            <p className="text-sm font-medium">{ORDER_STATUS[order.status].label}</p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{ORDER_STATUS[order.status].description}</p>
          <ul className="mt-3 space-y-3 text-sm">
            {(order.items ?? []).map((i, idx) => (
              <li key={idx} className="flex items-center gap-3">
                <GarmentArt
                  glyph="shirt"
                  tone="#d8d4cb"
                  label={i.product_name}
                  src={i.image_path ? productImageUrl(i.image_path) : undefined}
                  className="size-16 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{i.product_name}</p>
                  <p className="text-xs text-muted-foreground">{i.variant_label} · {i.quantity} {i.quantity === 1 ? "unidad" : "unidades"}</p>
                </div>
                <span className="tabular shrink-0">{formatMoney(i.unit_price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t pt-2 font-semibold"><span>Total</span><span className="tabular">{formatMoney(Number(order.total))}</span></p>
          <ol className="mt-4 space-y-1 text-xs text-muted-foreground">
            {(order.history ?? []).map((h, idx) => <li key={idx}>{formatDateTime(h.date)} · {ORDER_STATUS[h.status].label}</li>)}
          </ol>
        </section>
      ) : null}
    </div>
  )
}
