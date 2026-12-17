"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { CheckCircle2, Loader2, MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, describedBy } from "@/components/shared/field"
import { GarmentArt } from "@/components/shared/garment-art"
import { EmptyState } from "@/components/shared/empty-state"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useCart, useCartStore } from "@/stores/cart-store"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { SHIPPING_FEE } from "@/services/mock/commerce"
import { isBackendEnabled } from "@/lib/supabase/client"
import { computeTotals } from "@/modules/sales/domain/totals"
import { variantLabel, productPhoto } from "@/modules/products/domain/variants"
import { PAYMENT_METHOD } from "@/config/labels"
import { formatMoney } from "@/lib/format"
import { useStorefront } from "./use-storefront"
import type { Order, PaymentMethod } from "@/types/domain"
import { cn } from "@/lib/utils"

const schema = z
  .object({
    name: z.string().min(3, "Ingresa tu nombre y apellido."),
    email: z.email("Ingresa un correo válido."),
    phone: z.string().regex(/^[\d\s+]{10,15}$/, "Ingresa un celular válido (10 dígitos)."),
    city: z.string().min(2, "Ingresa tu ciudad."),
    deliveryMethod: z.enum(["delivery", "pickup"]),
    address: z.string(),
    paymentMethod: z.enum(["transfer", "nequi", "cash", "card"]),
    notes: z.string().max(300, "Máximo 300 caracteres."),
    consent: z.boolean().refine((v) => v, "Necesitamos tu autorización para gestionar el pedido."),
  })
  .refine((v) => v.deliveryMethod === "pickup" || v.address.trim().length >= 8, { message: "Ingresa la dirección de entrega.", path: ["address"] })
type Values = z.infer<typeof schema>

export function StorefrontCart({ slug }: { slug: string }) {
  const { store, products, variants, availability } = useStorefront(slug)
  const cart = useCart(slug)
  const { setQuantity, remove, clear, setShopper } = useCartStore()
  const { run, pending } = useAction()
  const [placed, setPlaced] = useState<Order | null>(null)
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", phone: "", city: store?.city ?? "", deliveryMethod: "delivery", address: "", paymentMethod: "transfer", notes: "", consent: false },
  })
  const delivery = useWatch({ control, name: "deliveryMethod" })
  const payment = useWatch({ control, name: "paymentMethod" })

  if (!store) return null

  if (placed) {
    const wa = `https://wa.me/57${store.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola, acabo de enviar el pedido ${placed.number} por ${formatMoney(placed.total)}.`)}`
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden />
        <h1 className="mt-4 font-display text-3xl font-semibold">¡Recibimos tu pedido!</h1>
        <p className="mt-2 text-foreground/75">Tu número de pedido es <span className="font-semibold text-foreground">{placed.number}</span>. {store.name} revisará la disponibilidad y te contactará para confirmar el pago y la entrega.</p>
        <div className="mt-6 rounded-lg bg-card p-4 text-left text-sm ring-1 ring-foreground/5">
          {placed.items.map((i) => <p key={i.variantId} className="flex justify-between py-0.5"><span>{i.quantity} × {i.productName} <span className="text-muted-foreground">({i.variantLabel})</span></span><span className="tabular">{formatMoney(i.unitPrice * i.quantity)}</span></p>)}
          <p className="mt-2 flex justify-between border-t border-foreground/5 pt-2 font-semibold"><span>Total</span><span className="tabular">{formatMoney(placed.total)}</span></p>
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"><a href={wa} target="_blank" rel="noreferrer"><MessageCircle /> Escribir por WhatsApp</a></Button>
          <Button asChild variant="outline"><Link href={`/shop/${slug}/account`}>Ver mis pedidos</Link></Button>
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          {isBackendEnabled
            ? "Guarda tu número de pedido: con él y tu correo puedes consultar el estado en “Mi pedido”. No se realizó ningún cobro."
            : "Simulado: el pedido aparece en el panel de la tienda como “Pendiente de confirmación”. No se realizó ningún cobro."}
        </p>
      </div>
    )
  }

  const lines = cart.flatMap((l) => {
    const v = variants.find((x) => x.id === l.variantId)
    const p = v && products.find((x) => x.id === v.productId)
    return v && p ? [{ ...l, variant: v, product: p, unitPrice: p.price, available: availability.get(v.id) ?? 0 }] : []
  })
  const fee = store.shippingFee ?? SHIPPING_FEE
  const shipping = delivery === "delivery" ? fee : 0
  const totals = computeTotals(lines, lines.length ? shipping : 0)
  const overStock = lines.filter((l) => l.quantity > l.available)

  async function onSubmit(values: Values) {
    const order = await run(() =>
      services.orders.place({
        storeId: store!.id,
        customer: { name: values.name.trim(), email: values.email, phone: values.phone, city: values.city },
        lines: cart,
        deliveryMethod: values.deliveryMethod,
        address: values.address.trim(),
        paymentMethod: values.paymentMethod as PaymentMethod,
        notes: values.notes.trim(),
      }),
    )
    if (order) {
      setShopper(slug, values.email.trim().toLowerCase())
      clear(slug)
      setPlaced(order)
      window.scrollTo({ top: 0 })
    }
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <EmptyState icon={ShoppingBag} title="Tu carrito está vacío" description="Explora el catálogo y agrega tus prendas favoritas." action={<Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"><Link href={`/shop/${slug}/catalog`}>Ir al catálogo</Link></Button>} />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-semibold">Tu carrito</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-8">
          <ul className="divide-y divide-foreground/5 rounded-lg bg-card ring-1 ring-foreground/5">
            {lines.map((l) => (
              <li key={l.variantId} className="flex gap-4 p-4">
                <Link href={`/shop/${slug}/product/${l.product.id}`} className="shrink-0"><GarmentArt glyph={l.product.glyph} tone={l.variant.colorHex} src={productPhoto(l.product)} className="h-24 w-20" /></Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/shop/${slug}/product/${l.product.id}`} className="font-medium hover:underline">{l.product.name}</Link>
                      <p className="text-sm text-muted-foreground">{variantLabel(l.variant)}</p>
                    </div>
                    <p className="tabular font-medium">{formatMoney(l.unitPrice * l.quantity)}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <div className="flex h-9 items-center rounded-md border border-foreground/15">
                      <button type="button" className="px-2.5 disabled:opacity-40" aria-label={`Restar ${l.product.name}`} disabled={l.quantity <= 1} onClick={() => setQuantity(slug, l.variantId, l.quantity - 1)}><Minus className="size-3.5" /></button>
                      <span className="tabular w-7 text-center text-sm">{l.quantity}</span>
                      <button type="button" className="px-2.5 disabled:opacity-40" aria-label={`Sumar ${l.product.name}`} disabled={l.quantity >= l.available} onClick={() => setQuantity(slug, l.variantId, l.quantity + 1)}><Plus className="size-3.5" /></button>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => remove(slug, l.variantId)}><Trash2 /> Quitar</Button>
                  </div>
                  {l.quantity > l.available ? <p className="mt-1 text-xs text-danger">Solo hay {l.available} disponibles. Ajusta la cantidad.</p> : null}
                </div>
              </li>
            ))}
          </ul>

          <section aria-labelledby="checkout-data" className="rounded-lg bg-card p-5 ring-1 ring-foreground/5">
            <h2 id="checkout-data" className="font-display text-xl font-semibold">Tus datos</h2>
            <p className="mt-1 text-sm text-foreground/75">No necesitas crear una cuenta. Usaremos estos datos solo para gestionar tu pedido.</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nombre completo" htmlFor="name" error={errors.name?.message} required className="sm:col-span-2"><Input autoComplete="name" {...describedBy("name", errors.name?.message)} {...register("name")} /></Field>
              <Field label="Correo" htmlFor="email" error={errors.email?.message} required><Input type="email" autoComplete="email" {...describedBy("email", errors.email?.message)} {...register("email")} /></Field>
              <Field label="Celular / WhatsApp" htmlFor="phone" error={errors.phone?.message} required><Input type="tel" autoComplete="tel" {...describedBy("phone", errors.phone?.message)} {...register("phone")} /></Field>
            </div>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium">Entrega</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {([["delivery", "Envío a domicilio", formatMoney(fee)], ["pickup", "Recoger en tienda", "Gratis"]] as const).map(([value, label, price]) => (
                  <label key={value} className={cn("flex cursor-pointer items-center justify-between rounded-md border border-foreground/10 px-3 py-3 text-sm", delivery === value && "border-[var(--brand)] ring-1 ring-[var(--brand)]")}>
                    <span className="flex items-center gap-2"><input type="radio" value={value} className="accent-[var(--brand)]" checked={delivery === value} onChange={() => setValue("deliveryMethod", value, { shouldValidate: true })} />{label}</span>
                    <span className="text-muted-foreground">{price}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Ciudad" htmlFor="city" error={errors.city?.message} required><Input autoComplete="address-level2" {...describedBy("city", errors.city?.message)} {...register("city")} /></Field>
              {delivery === "delivery" ? (
                <Field label="Dirección" htmlFor="address" error={errors.address?.message} required><Input autoComplete="street-address" {...describedBy("address", errors.address?.message)} {...register("address")} /></Field>
              ) : (
                <div className="text-sm text-foreground/75"><p className="font-medium text-foreground">Recoge en</p><p>{store.address}</p></div>
              )}
            </div>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium">¿Cómo prefieres pagar?</legend>
              <div className="flex flex-wrap gap-2">
                {(["transfer", "nequi", "cash", "card"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={payment === m} onClick={() => setValue("paymentMethod", m)} className={cn("h-9 rounded-full border border-foreground/15 px-4 text-sm", payment === m && "border-[var(--brand)] bg-[var(--brand)] text-white")}>
                    {m === "cash" ? "Efectivo contra entrega" : m === "card" ? "Tarjeta en tienda" : PAYMENT_METHOD[m].label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">No cobramos en línea. La tienda te confirma el pedido y coordina el pago contigo.</p>
            </fieldset>
            <Field label="Notas para la tienda" htmlFor="notes" error={errors.notes?.message} className="mt-4"><Textarea rows={2} {...describedBy("notes", errors.notes?.message)} {...register("notes")} placeholder="Ej. horario de entrega preferido" /></Field>
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 accent-[var(--brand)]" {...register("consent")} aria-invalid={errors.consent ? true : undefined} />
              <span>Autorizo el tratamiento de mis datos para gestionar este pedido.</span>
            </label>
            {errors.consent ? <p role="alert" className="mt-1 text-xs text-danger">{errors.consent.message}</p> : null}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-lg bg-card p-5 ring-1 ring-foreground/5">
            <h2 className="font-display text-xl font-semibold">Resumen</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-foreground/75">Subtotal ({lines.reduce((a, l) => a + l.quantity, 0)} artículos)</dt><dd className="tabular">{formatMoney(totals.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-foreground/75">Envío</dt><dd className="tabular">{shipping ? formatMoney(shipping) : "Gratis"}</dd></div>
              <div className="flex justify-between border-t border-foreground/5 pt-3 text-base font-semibold"><dt>Total</dt><dd className="tabular">{formatMoney(totals.total)}</dd></div>
            </dl>
            <Button type="submit" size="lg" className="mt-5 w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={pending || overStock.length > 0}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Enviar pedido
            </Button>
            {overStock.length > 0 ? <p className="mt-2 text-xs text-danger">Ajusta las cantidades marcadas para continuar.</p> : null}
            <p className="mt-3 text-center text-xs text-muted-foreground">Al enviar, tu pedido queda pendiente de confirmación por la tienda.</p>
          </div>
          <DemoNotice className="mt-3">Demostración: no se procesan pagos ni se envían mensajes reales.</DemoNotice>
        </aside>
      </form>
    </div>
  )
}
