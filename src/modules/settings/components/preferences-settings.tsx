"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { PAYMENT_METHOD } from "@/config/labels"
import { SettingsNav } from "./settings-nav"
import type { PaymentMethod } from "@/types/domain"

interface Prefs {
  showOutOfStock: boolean
  showStockCount: boolean
  requireAccountToOrder: boolean
  reservationHours: number
  defaultMinStock: number
  sellerDiscountLimit: number
  payments: PaymentMethod[]
  shippingFee: number
  returnPolicy: string
}

const DEFAULTS: Prefs = {
  showOutOfStock: true,
  showStockCount: false,
  requireAccountToOrder: false,
  reservationHours: 24,
  defaultMinStock: 3,
  sellerDiscountLimit: 10,
  payments: ["cash", "card", "transfer", "nequi"],
  shippingFee: 12000,
  returnPolicy: "Cambios dentro de los 30 días siguientes a la compra, con etiqueta y comprobante. No aplica para accesorios en promoción.",
}

function ToggleRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div><Label htmlFor={id}>{label}</Label><p className="mt-0.5 text-xs text-muted-foreground">{hint}</p></div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

export function PreferencesSettings() {
  const [prefs, setPrefs] = useState(DEFAULTS)
  const [saved, setSaved] = useState(DEFAULTS)
  const [pending, setPending] = useState(false)
  const dirty = JSON.stringify(prefs) !== JSON.stringify(saved)
  const invalid = prefs.reservationHours < 1 || prefs.reservationHours > 168 || prefs.payments.length === 0 || prefs.defaultMinStock < 0 || prefs.sellerDiscountLimit < 0 || prefs.sellerDiscountLimit > 30
  const set = <K extends keyof Prefs>(key: K, value: Prefs[K]) => setPrefs((p) => ({ ...p, [key]: value }))

  return (
    <>
      <PageHeader
        title="Configuración"
        description="Preferencias del catálogo virtual y de la operación diaria."
        actions={
          <>
            <Button variant="outline" disabled={!dirty} onClick={() => setPrefs(saved)}>Descartar</Button>
            <Button disabled={!dirty || invalid || pending} onClick={async () => { setPending(true); await new Promise((r) => setTimeout(r, 450)); setSaved(prefs); setPending(false); toast.success("Preferencias guardadas", { description: "Simulado: no se aplican al resto de la demo." }) }}>
              {pending ? <Loader2 className="animate-spin" /> : null}Guardar
            </Button>
          </>
        }
      />
      <SettingsNav />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Catálogo virtual">
          <div className="divide-y">
            <ToggleRow id="p-out" label="Mostrar productos agotados" hint="Aparecen marcados como agotados y no se pueden agregar al carrito." checked={prefs.showOutOfStock} onChange={(v) => set("showOutOfStock", v)} />
            <ToggleRow id="p-count" label="Mostrar unidades disponibles" hint="Ej. “Quedan 2”. Útil para generar urgencia." checked={prefs.showStockCount} onChange={(v) => set("showStockCount", v)} />
            <ToggleRow id="p-account" label="Exigir cuenta para pedir" hint="Si está apagado, el cliente solo deja sus datos al enviar el pedido." checked={prefs.requireAccountToOrder} onChange={(v) => set("requireAccountToOrder", v)} />
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="p-ship">Costo de domicilio (COP)</Label><Input id="p-ship" type="number" min={0} step={1000} value={prefs.shippingFee} onChange={(e) => set("shippingFee", Math.max(0, Number(e.target.value)))} /></div>
          </div>
        </Section>
        <Section title="Pedidos y reservas">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-res">Vencimiento de reservas (horas)</Label>
              <Input id="p-res" type="number" min={1} max={168} value={prefs.reservationHours} onChange={(e) => set("reservationHours", Math.floor(Number(e.target.value)))} aria-invalid={prefs.reservationHours < 1 || prefs.reservationHours > 168 ? true : undefined} />
              <p className="text-xs text-muted-foreground">Un pedido pendiente reserva unidades durante este tiempo; luego la reserva se libera. Política pendiente de definir con el negocio.</p>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Métodos de pago aceptados</legend>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(PAYMENT_METHOD) as PaymentMethod[]).map((m) => (
                  <label key={m} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={prefs.payments.includes(m)} onCheckedChange={(v) => set("payments", v ? [...prefs.payments, m] : prefs.payments.filter((x) => x !== m))} />
                    {PAYMENT_METHOD[m].label}
                  </label>
                ))}
              </div>
              {prefs.payments.length === 0 ? <p className="mt-1 text-xs text-danger">Selecciona al menos un método.</p> : null}
            </fieldset>
          </div>
        </Section>
        <Section title="Operación">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="p-min">Stock mínimo por defecto</Label><Input id="p-min" type="number" min={0} value={prefs.defaultMinStock} onChange={(e) => set("defaultMinStock", Math.floor(Number(e.target.value)))} /></div>
            <div className="space-y-1.5"><Label htmlFor="p-disc">Descuento máximo del vendedor (%)</Label><Input id="p-disc" type="number" min={0} max={30} value={prefs.sellerDiscountLimit} onChange={(e) => set("sellerDiscountLimit", Math.floor(Number(e.target.value)))} aria-invalid={prefs.sellerDiscountLimit > 30 ? true : undefined} /></div>
          </div>
        </Section>
        <Section title="Políticas">
          <div className="space-y-1.5">
            <Label htmlFor="p-policy">Política de cambios y devoluciones</Label>
            <Textarea id="p-policy" rows={4} value={prefs.returnPolicy} onChange={(e) => set("returnPolicy", e.target.value)} />
            <p className="text-xs text-muted-foreground">Se muestra en la ficha de producto y en el comprobante.</p>
          </div>
        </Section>
      </div>
    </>
  )
}
