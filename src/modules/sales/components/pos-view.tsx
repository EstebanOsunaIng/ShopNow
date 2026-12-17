"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Banknote, CreditCard, Landmark, Loader2, Minus, Plus, ScanBarcode, ShoppingCart, Smartphone, Trash2, UserRound, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { GarmentArt } from "@/components/shared/garment-art"
import { SearchInput } from "@/components/shared/search-input"
import { EmptyState } from "@/components/shared/empty-state"
import { useCollection, useCurrentUser } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { matches } from "@/lib/search"
import { formatMoney } from "@/lib/format"
import { availableStock } from "@/modules/inventory/domain/stock"
import { variantLabel, productPhoto } from "@/modules/products/domain/variants"
import { applyPercentDiscount, computeTotals, MAX_DISCOUNT_PERCENT, SELLER_DISCOUNT_LIMIT } from "../domain/totals"
import { PosVariantDialog } from "./pos-variant-dialog"
import { ReceiptPreview } from "./receipt-preview"
import type { PaymentMethod, Product, Sale } from "@/types/domain"
import { cn } from "@/lib/utils"
import { isBackendEnabled } from "@/lib/supabase/config"

interface CartLine { variantId: string; quantity: number }

const PAYMENTS: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: "cash", label: "Efectivo", icon: Banknote },
  { id: "card", label: "Tarjeta", icon: CreditCard },
  { id: "transfer", label: "Transfer.", icon: Landmark },
  { id: "nequi", label: "Nequi", icon: Smartphone },
]

const NO_CUSTOMER = "none"

export function PosView() {
  const products = useCollection("products")
  const categories = useCollection("categories")
  const customers = useCollection("customers")
  const cashSessions = useCollection("cashSessions")
  const stores = useCollection("stores")
  const { variantsByProduct, variantById, productById, reserved, customerById, userById } = useLookups()
  const user = useCurrentUser()
  const { run, pending } = useAction()

  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<string | null>(null)
  const [barcode, setBarcode] = useState("")
  const [cart, setCart] = useState<CartLine[]>([])
  const [customerId, setCustomerId] = useState(NO_CUSTOMER)
  const [discount, setDiscount] = useState(0)
  const [payment, setPayment] = useState<PaymentMethod>("cash")
  const [cashReceived, setCashReceived] = useState("")
  const [picking, setPicking] = useState<Product | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [completed, setCompleted] = useState<Sale | null>(null)
  const barcodeRef = useRef<HTMLInputElement>(null)

  const sessionOpen = cashSessions.some((s) => s.status === "open")
  const sellerLimit = user.role === "SELLER" ? SELLER_DISCOUNT_LIMIT : MAX_DISCOUNT_PERCENT

  const catalog = useMemo(
    () => products.filter((p) => p.status === "active" && (!category || p.categoryId === category) && matches(query, p.name, p.sku)),
    [products, category, query],
  )

  /** Units that can still go into this cart line. */
  const canAdd = (variantId: string) => {
    const v = variantById.get(variantId)
    if (!v) return 0
    const inCart = cart.find((l) => l.variantId === variantId)?.quantity ?? 0
    return availableStock(v, reserved) - inCart
  }

  function add(variantId: string) {
    const v = variantById.get(variantId)!
    if (canAdd(variantId) <= 0) {
      toast.error(`Sin unidades disponibles de ${productById.get(v.productId)?.name} (${variantLabel(v)}).`)
      return
    }
    setCart((c) => (c.some((l) => l.variantId === variantId) ? c.map((l) => (l.variantId === variantId ? { ...l, quantity: l.quantity + 1 } : l)) : [...c, { variantId, quantity: 1 }]))
    toast.success(`${productById.get(v.productId)?.name} · ${variantLabel(v)}`, { description: "Agregado al carrito", duration: 1500 })
  }

  function onProductClick(product: Product) {
    const list = variantsByProduct.get(product.id) ?? []
    if (list.length === 1) add(list[0].id)
    else setPicking(product)
  }

  function onBarcode(event: React.FormEvent) {
    event.preventDefault()
    const code = barcode.trim()
    if (!code) return
    const v = [...variantById.values()].find((x) => x.barcode === code || x.sku.toLowerCase() === code.toLowerCase())
    if (!v) toast.error(`No existe un producto con el código ${code}.`)
    else if (productById.get(v.productId)?.status !== "active") toast.error("El producto está inactivo.")
    else add(v.id)
    setBarcode("")
    barcodeRef.current?.focus()
  }

  const lines = cart.map((l) => {
    const v = variantById.get(l.variantId)!
    const p = productById.get(v.productId)!
    return { ...l, variant: v, product: p, unitPrice: p.price }
  })
  const pct = Math.min(discount, sellerLimit)
  const totals = computeTotals(applyPercentDiscount(lines, pct))
  const units = cart.reduce((a, l) => a + l.quantity, 0)
  const received = Number(cashReceived) || 0
  const change = payment === "cash" && received > 0 ? received - totals.total : 0
  const cashError = payment === "cash" && cashReceived !== "" && received < totals.total

  function reset() {
    setCart([]); setDiscount(0); setCustomerId(NO_CUSTOMER); setCashReceived(""); setPayment("cash")
  }

  async function checkout() {
    if (cart.length === 0) return
    const sale = await run(() =>
      services.sales.create({
        lines: cart,
        customerId: customerId === NO_CUSTOMER ? null : customerId,
        paymentMethod: payment,
        discountPercent: pct,
        sellerId: user.id,
        cashReceived: payment === "cash" && cashReceived !== "" ? received : undefined,
      }),
    )
    if (sale) {
      setCompleted(sale)
      setCartOpen(false)
      reset()
    }
  }

  const cartPanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="font-semibold">Venta actual</h2>
        {cart.length > 0 ? <Button variant="ghost" size="sm" onClick={reset}><X /> Vaciar</Button> : null}
      </div>
      <div className="border-b px-4 py-3">
        <Label htmlFor="pos-customer" className="mb-1.5 text-xs text-muted-foreground">Cliente</Label>
        <Select value={customerId} onValueChange={setCustomerId}>
          <SelectTrigger id="pos-customer" className="w-full"><UserRound className="text-muted-foreground" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_CUSTOMER}>Consumidor final</SelectItem>
            {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {lines.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="Carrito vacío" description="Escanea un código o toca un producto para agregarlo." />
        ) : (
          <ul className="divide-y">
            {lines.map((line) => (
              <li key={line.variantId} className="flex gap-3 px-4 py-3">
                <GarmentArt glyph={line.product.glyph} tone={line.variant.colorHex} src={productPhoto(line.product)} className="size-11 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{line.product.name}</p>
                  <p className="text-xs text-muted-foreground">{variantLabel(line.variant)} · {formatMoney(line.unitPrice)}</p>
                  <div className="mt-1.5 flex items-center gap-1">
                    <Button variant="outline" size="icon-xs" aria-label="Restar una unidad" onClick={() => setCart((c) => c.map((l) => (l.variantId === line.variantId ? { ...l, quantity: Math.max(1, l.quantity - 1) } : l)))} disabled={line.quantity <= 1}><Minus /></Button>
                    <span className="tabular w-7 text-center text-sm" aria-label="Cantidad">{line.quantity}</span>
                    <Button variant="outline" size="icon-xs" aria-label="Sumar una unidad" onClick={() => add(line.variantId)} disabled={canAdd(line.variantId) <= 0}><Plus /></Button>
                    {canAdd(line.variantId) <= 0 ? <span className="ml-1 text-[11px] text-warning">Máx. disponible</span> : null}
                  </div>
                </div>
                <div className="flex flex-col items-end justify-between">
                  <span className="tabular text-sm font-medium">{formatMoney(line.unitPrice * line.quantity)}</span>
                  <Button variant="ghost" size="icon-xs" aria-label={`Eliminar ${line.product.name}`} onClick={() => setCart((c) => c.filter((l) => l.variantId !== line.variantId))}><Trash2 /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="space-y-3 border-t bg-muted/30 px-4 py-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label htmlFor="pos-discount" className="text-xs text-muted-foreground">Descuento</Label>
            <span className="text-[11px] text-muted-foreground">Máx. {sellerLimit} % para tu rol</span>
          </div>
          <div className="flex gap-1.5">
            {[0, 5, 10, 15].map((d) => (
              <button key={d} type="button" disabled={d > sellerLimit} onClick={() => setDiscount(d)} aria-pressed={discount === d} className={cn("h-8 flex-1 rounded-md border bg-background text-xs transition-colors hover:bg-muted disabled:opacity-40", discount === d && "border-primary bg-accent text-accent-foreground")}>
                {d === 0 ? "Sin" : `${d} %`}
              </button>
            ))}
            <Input id="pos-discount" type="number" min={0} max={sellerLimit} value={discount} onChange={(e) => setDiscount(Math.max(0, Math.floor(Number(e.target.value))))} className="h-8 w-16 bg-background text-xs" aria-label="Descuento personalizado en porcentaje" />
          </div>
          {discount > sellerLimit ? <p className="mt-1 text-[11px] text-warning">Se aplicará {sellerLimit} %. Un descuento mayor requiere autorización de un administrador.</p> : null}
        </div>
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">Método de pago</p>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Método de pago">
            {PAYMENTS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={payment === p.id} onClick={() => setPayment(p.id)} className={cn("flex flex-col items-center gap-0.5 rounded-md border bg-background py-1.5 text-[11px] transition-colors hover:bg-muted", payment === p.id && "border-primary bg-accent text-accent-foreground")}>
                <p.icon className="size-4" aria-hidden />
                {p.label}
              </button>
            ))}
          </div>
        </div>
        {payment === "cash" ? (
          <div className="grid grid-cols-2 items-end gap-2">
            <div>
              <Label htmlFor="pos-cash" className="mb-1.5 text-xs text-muted-foreground">Efectivo recibido</Label>
              <Input id="pos-cash" type="number" min={0} step={1000} inputMode="numeric" value={cashReceived} onChange={(e) => setCashReceived(e.target.value)} className="bg-background" aria-invalid={cashError ? true : undefined} />
            </div>
            <p className={cn("pb-2 text-right text-sm", cashError ? "text-danger" : "text-muted-foreground")}>
              {cashError ? "Monto insuficiente" : change > 0 ? <>Cambio <span className="tabular font-semibold text-foreground">{formatMoney(change)}</span></> : null}
            </p>
          </div>
        ) : null}
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between text-muted-foreground"><dt>Subtotal ({units} u.)</dt><dd className="tabular">{formatMoney(totals.subtotal)}</dd></div>
          {totals.discount > 0 ? <div className="flex justify-between text-muted-foreground"><dt>Descuento {pct} %</dt><dd className="tabular">−{formatMoney(totals.discount)}</dd></div> : null}
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="tabular">{formatMoney(totals.total)}</dd></div>
        </dl>
        {!sessionOpen ? <p className="text-[11px] text-warning">La caja está cerrada: la venta no quedará en un turno. <Link href="/cash-register" className="underline">Abrir caja</Link></p> : null}
        <Button size="lg" className="w-full" disabled={cart.length === 0 || pending || cashError} onClick={checkout}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Cobrar {cart.length > 0 ? formatMoney(totals.total) : ""}
        </Button>
        <p className="text-center text-[11px] text-muted-foreground">{isBackendEnabled ? "El pago se recibe en la tienda; aquí solo se registra." : "Venta de demostración: no procesa pagos reales."}</p>
      </div>
    </div>
  )

  const sampleBarcode = [...variantById.values()].find((v) => v.stock > 2)?.barcode

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-3.5rem)] sm:-mx-6 lg:-mx-8">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="space-y-3 border-b bg-background px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row">
            <form onSubmit={onBarcode} className="relative flex-1 sm:max-w-xs">
              <ScanBarcode className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input ref={barcodeRef} autoFocus value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Escanea o escribe el código" aria-label="Código de barras o SKU" className="pl-8 font-mono" />
            </form>
            <SearchInput value={query} onChange={setQuery} placeholder="Buscar producto" className="sm:w-64" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Categorías">
            <button type="button" onClick={() => setCategory(null)} aria-pressed={!category} className={cn("h-7 shrink-0 rounded-full border px-3 text-xs transition-colors hover:bg-muted", !category && "border-primary bg-accent text-accent-foreground")}>Todo</button>
            {categories.map((c) => (
              <button key={c.id} type="button" onClick={() => setCategory(c.id)} aria-pressed={category === c.id} className={cn("h-7 shrink-0 rounded-full border px-3 text-xs whitespace-nowrap transition-colors hover:bg-muted", category === c.id && "border-primary bg-accent text-accent-foreground")}>{c.name}</button>
            ))}
          </div>
          {sampleBarcode ? <p className="text-[11px] text-muted-foreground">Prueba el lector con el código <button type="button" className="font-mono underline" onClick={() => { setBarcode(sampleBarcode); barcodeRef.current?.focus() }}>{sampleBarcode}</button> y presiona Enter.</p> : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4 pb-24 sm:p-6 lg:pb-6">
          {catalog.length === 0 ? (
            <EmptyState title="No hay productos" description="Cambia la búsqueda o la categoría." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {catalog.map((p) => {
                const list = variantsByProduct.get(p.id) ?? []
                const avail = list.reduce((a, v) => a + availableStock(v, reserved), 0)
                return (
                  <button key={p.id} type="button" onClick={() => onProductClick(p)} disabled={avail === 0} className="group flex flex-col rounded-lg border bg-card p-2 text-left shadow-xs transition hover:border-primary/40 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50">
                    <GarmentArt glyph={p.glyph} tone={p.images[0].tone} src={productPhoto(p)} className="w-full" />
                    <span className="mt-2 line-clamp-2 text-sm leading-snug font-medium">{p.name}</span>
                    <span className="mt-auto flex items-baseline justify-between pt-1">
                      <span className="tabular text-sm font-semibold">{formatMoney(p.price)}</span>
                      <span className={cn("text-[11px]", avail === 0 ? "text-danger" : "text-muted-foreground")}>{avail === 0 ? "Agotado" : `${avail} disp.`}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <aside className="hidden w-[380px] shrink-0 border-l bg-card lg:block" aria-label="Carrito">{cartPanel}</aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card p-3 lg:hidden">
        <Button size="lg" className="w-full justify-between" onClick={() => setCartOpen(true)}>
          <span className="flex items-center gap-2"><ShoppingCart /> {units} {units === 1 ? "artículo" : "artículos"}</span>
          <span className="tabular">{formatMoney(totals.total)}</span>
        </Button>
      </div>
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent side="right" className="w-full p-0 sm:max-w-md">
          <SheetTitle className="sr-only">Carrito</SheetTitle>
          <SheetDescription className="sr-only">Detalle de la venta actual</SheetDescription>
          {cartPanel}
        </SheetContent>
      </Sheet>

      <PosVariantDialog
        product={picking}
        variants={picking ? variantsByProduct.get(picking.id) ?? [] : []}
        available={(v) => canAdd(v.id)}
        onClose={() => setPicking(null)}
        onPick={(id) => { add(id); setPicking(null) }}
      />

      <Dialog open={Boolean(completed)} onOpenChange={(v) => !v && setCompleted(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Venta {completed?.number} registrada</DialogTitle>
            <DialogDescription>Existencias descontadas y movimiento de caja registrado{isBackendEnabled ? "." : " (simulado)."}</DialogDescription>
          </DialogHeader>
          {completed ? (
            <ReceiptPreview sale={completed} store={stores[0]} customerName={completed.customerId ? customerById.get(completed.customerId)?.name : undefined} sellerName={userById.get(completed.sellerId)?.name} />
          ) : null}
          <p className="text-center text-xs text-muted-foreground">Vista previa del comprobante interno. No se envió a ninguna impresora.</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" asChild><Link href={`/sales/${completed?.id}`}>Ver detalle</Link></Button>
            <Button onClick={() => { setCompleted(null); barcodeRef.current?.focus() }}>Nueva venta</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
