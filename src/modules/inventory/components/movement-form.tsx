"use client"

import { useMemo, useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Field } from "@/components/shared/field"
import { Section } from "@/components/shared/section"
import { DemoNotice } from "@/components/shared/demo-notice"
import { GarmentArt } from "@/components/shared/garment-art"
import { useCurrentUser } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { variantLabel, productPhoto } from "@/modules/products/domain/variants"
import { VariantPicker } from "./variant-picker"
import { cn } from "@/lib/utils"

export type ManualType = "entry" | "exit" | "adjustment" | "damage"

const REASONS: Record<"entry" | "exit" | "adjustment", string[]> = {
  entry: ["Ingreso por producción propia", "Devolución de préstamo", "Traslado desde bodega", "Otro"],
  exit: ["Prenda dañada", "Préstamo para sesión de fotos", "Obsequio o muestra", "Pérdida o robo", "Otro"],
  adjustment: ["Diferencia en conteo físico", "Corrección de registro", "Otro"],
}

interface Line {
  variantId: string
  /** entries/exits: units; adjustments: counted quantity */
  value: string
}

/**
 * Inventory movement form. Adjustments ask for the physically counted quantity
 * and compute the difference, which is how stores usually do cycle counts.
 */
export function MovementForm({ type }: { type: "entry" | "exit" | "adjustment" }) {
  const { variantById, productById } = useLookups()
  const user = useCurrentUser()
  const { run, pending } = useAction()
  const [lines, setLines] = useState<Line[]>([])
  const [reason, setReason] = useState(REASONS[type][0])
  const [otherReason, setOtherReason] = useState("")
  const [note, setNote] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const isDamage = type === "exit" && (reason === "Prenda dañada" || reason === "Pérdida o robo")
  const finalReason = reason === "Otro" ? otherReason.trim() : reason

  const errors = useMemo(
    () =>
      lines.map((line) => {
        const v = variantById.get(line.variantId)
        const n = Number(line.value)
        if (line.value === "" || !Number.isInteger(n)) return "Ingresa un número entero."
        if (n < 0) return "No se permiten cantidades negativas."
        if (type !== "adjustment" && n === 0) return "Debe ser mayor que cero."
        if (type === "exit" && v && n > v.stock) return `Solo hay ${v.stock} u. en stock.`
        if (type === "adjustment" && v && n === v.stock) return "Coincide con el sistema: no hay diferencia."
        return null
      }),
    [lines, variantById, type],
  )

  const reasonError = submitted && !finalReason ? "Indica el motivo." : undefined
  const canSubmit = lines.length > 0 && errors.every((e) => e === null) && finalReason.length > 0

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (!canSubmit) return
    const result = await run(
      () =>
        services.inventory.registerMovement({
          type: type === "exit" && isDamage ? "damage" : type,
          lines: lines.map((l) => {
            const v = variantById.get(l.variantId)!
            return { variantId: l.variantId, quantity: type === "adjustment" ? Number(l.value) - v.stock : Number(l.value) }
          }),
          reason: finalReason,
          note: note.trim(),
          userId: user.id,
        }),
      (count) => `${count} ${count === 1 ? "movimiento registrado" : "movimientos registrados"}`,
    )
    if (result !== undefined) {
      setLines([])
      setNote("")
      setSubmitted(false)
    }
  }

  const copy = {
    entry: { title: "Nueva entrada", qty: "Unidades que ingresan", button: "Registrar entrada" },
    exit: { title: "Nueva salida", qty: "Unidades que salen", button: "Registrar salida" },
    adjustment: { title: "Nuevo ajuste por conteo", qty: "Cantidad contada", button: "Registrar ajuste" },
  }[type]

  return (
    <Section title={copy.title} description={type === "adjustment" ? "Ingresa lo que contaste físicamente; el sistema calcula la diferencia." : "Agrega una o varias variantes."}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <VariantPicker onSelect={(id) => setLines((l) => [...l, { variantId: id, value: type === "adjustment" ? String(variantById.get(id)?.stock ?? 0) : "1" }])} excludeIds={lines.map((l) => l.variantId)} className="w-full" />
        {lines.length === 0 ? (
          <p className={cn("rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground", submitted && "border-danger/40 text-danger")}>Aún no has agregado variantes.</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {lines.map((line, index) => {
              const v = variantById.get(line.variantId)!
              const p = productById.get(v.productId)!
              const n = Number(line.value)
              const diff = type === "adjustment" && line.value !== "" ? n - v.stock : null
              const after = type === "entry" ? v.stock + (n || 0) : type === "exit" ? v.stock - (n || 0) : n
              return (
                <li key={line.variantId} className="flex flex-wrap items-center gap-3 p-3">
                  <GarmentArt glyph={p.glyph} tone={v.colorHex} src={productPhoto(p)} className="size-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{variantLabel(v)} · Stock actual {v.stock}</p>
                  </div>
                  <div className="w-28">
                    <Input
                      type="number"
                      min={0}
                      max={type === "exit" ? v.stock : undefined}
                      inputMode="numeric"
                      aria-label={`${copy.qty} de ${p.name} ${variantLabel(v)}`}
                      aria-invalid={errors[index] ? true : undefined}
                      value={line.value}
                      onChange={(e) => setLines((all) => all.map((l, i) => (i === index ? { ...l, value: e.target.value } : l)))}
                    />
                  </div>
                  <div className="w-28 text-right text-xs">
                    {diff !== null ? (
                      <span className={cn("tabular font-medium", diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-muted-foreground")}>{diff > 0 ? `+${diff}` : diff} u.</span>
                    ) : null}
                    <span className="block text-muted-foreground">Queda en {Number.isFinite(after) && after >= 0 ? after : "—"}</span>
                  </div>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setLines((all) => all.filter((_, i) => i !== index))} aria-label={`Quitar ${p.name}`}><Trash2 /></Button>
                  {errors[index] ? <p role="alert" className="w-full text-xs text-danger">{errors[index]}</p> : null}
                </li>
              )
            })}
          </ul>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Motivo" htmlFor="reason" required error={reason !== "Otro" ? reasonError : undefined}>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger id="reason" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {REASONS[type].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          {reason === "Otro" ? (
            <Field label="Describe el motivo" htmlFor="otherReason" required error={reasonError}>
              <Input id="otherReason" value={otherReason} onChange={(e) => setOtherReason(e.target.value)} aria-invalid={reasonError ? true : undefined} />
            </Field>
          ) : null}
          <Field label="Observaciones" htmlFor="note" className="sm:col-span-2" hint="Opcional. Queda en el historial del movimiento.">
            <Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {isDamage ? <p className="text-xs text-muted-foreground">Se registrará como movimiento de tipo “Pérdida / daño”.</p> : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <DemoNotice className="sm:max-w-md" />
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            {copy.button}
          </Button>
        </div>
      </form>
    </Section>
  )
}
