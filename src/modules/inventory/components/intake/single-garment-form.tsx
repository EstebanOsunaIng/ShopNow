"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Info, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Field } from "@/components/shared/field"
import { Section } from "@/components/shared/section"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useAction } from "@/hooks/use-action"
import { DomainError } from "@/lib/errors"
import { formatMoney } from "@/lib/format"
import { releasePreviews } from "@/lib/images"
import { DEFAULT_CATEGORY_NAME, matchDraft, nameKey, validateDraft } from "../../domain/garment-intake"
import { useGarmentIntake } from "../../application/use-garment-intake"
import { PhotoDrop } from "./photo-drop"
import { rowsToSizes, SizeQuantityEditor, type SizeRow } from "./size-quantity-editor"

const DEFAULT_CATEGORY = "__default"

/** Single garment: photo, name and units per size. Price and category are optional. */
export function SingleGarmentForm() {
  const { catalog, categories, resolveCategories, submit } = useGarmentIntake()
  const { run, pending } = useAction()
  const [photo, setPhoto] = useState<File | null>(null)
  const [name, setName] = useState("")
  const [rows, setRows] = useState<SizeRow[]>([])
  const [price, setPrice] = useState("")
  const [category, setCategory] = useState(DEFAULT_CATEGORY)
  const [submitted, setSubmitted] = useState(false)
  const [last, setLast] = useState<{ name: string; productId: string; units: number } | null>(null)

  const sizes = rowsToSizes(rows)
  const priceValue = price.trim() === "" ? null : Number(price)
  const issues = validateDraft({ name, sizes, price: priceValue })
  const match = useMemo(() => matchDraft(catalog, { name, sizes: rowsToSizes(rows) }), [catalog, name, rows])
  const existing = match.product
  const stockBySize = useMemo(() => {
    if (!existing) return undefined
    return new Map(catalog.variants.filter((v) => v.productId === existing.id).map((v) => [v.size.toLowerCase(), v.stock]))
  }, [catalog.variants, existing])
  const existingHasPhoto = existing?.images.some((img) => img.url) ?? false
  const allIssues = [...issues, ...match.issues]
  const units = sizes.reduce((acc, s) => acc + (Number.isFinite(s.quantity) ? s.quantity : 0), 0)
  const hasGeneral = categories.some((c) => nameKey(c.name) === nameKey(DEFAULT_CATEGORY_NAME))

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (allIssues.length > 0 || (!photo && !existing)) return
    const results = await run(async () => {
      const ids = existing ? null : await resolveCategories([category === DEFAULT_CATEGORY ? "" : (categories.find((c) => c.id === category)?.name ?? "")])
      const categoryId = existing?.categoryId ?? ids?.values().next().value ?? ""
      const [result] = await submit([{ key: "single", name, sizes, price: priceValue, categoryId, photo }])
      if (!result.ok) throw new DomainError(result.error ?? "No se pudo guardar la prenda.")
      if (result.warning) toast.warning(result.warning)
      return result
    }, (r) => (existing ? `Se sumaron ${r.units} u. a ${r.name}` : `${r.name} quedó en el inventario con ${r.units} u.`))
    if (results) {
      setLast({ name: results.name, productId: results.productId ?? "", units: results.units })
      // The saved photo keeps showing in the catalog through its own URL; free the local preview.
      if (photo) releasePreviews([photo])
      setPhoto(null)
      setName("")
      setRows([])
      setPrice("")
      setSubmitted(false)
    }
  }

  const photoMissing = submitted && !photo && !existing

  return (
    <Section title="Ingresar una prenda" description="Sube la foto, escribe el nombre y cuántas unidades llegan de cada talla.">
      <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="space-y-1.5">
          <PhotoDrop id="garment-photo" value={photo} onChange={setPhoto} invalid={photoMissing} className="mx-auto w-full max-w-[260px]" />
          {photoMissing ? <p id="garment-photo-error" role="alert" className="text-center text-xs text-danger">Agrega la foto de la prenda.</p> : null}
          {existing && existingHasPhoto && photo ? <p className="text-center text-xs text-muted-foreground">Esta prenda ya tiene foto; se conservará la actual.</p> : null}
        </div>

        <div className="space-y-5">
          <Field label="Nombre de la prenda" htmlFor="garment-name" required error={submitted && !name.trim() ? "Escribe el nombre." : undefined}>
            <Input id="garment-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Camisa de lino azul" maxLength={160} autoComplete="off" />
          </Field>

          {existing ? (
            <p className="flex items-start gap-2 rounded-md border border-info/30 bg-info-soft/60 px-3 py-2 text-xs text-info">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>
                Ya tienes <Link href={`/products/${existing.id}`} className="font-medium underline">{existing.name}</Link> en el inventario. Las unidades se sumarán a esa prenda
                {match.added.length > 0 ? ` y se agregarán las tallas ${match.added.map((s) => s.size).join(", ")}` : ""}.
              </span>
            </p>
          ) : null}

          <div className="space-y-1.5">
            <p className="text-[13px] font-medium">Tallas y unidades<span className="text-danger" aria-hidden>*</span></p>
            <SizeQuantityEditor value={rows} onChange={setRows} currentStock={stockBySize} invalid={submitted && rows.length === 0} />
          </div>

          {!existing ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Precio de venta" htmlFor="garment-price" hint={priceValue ? formatMoney(priceValue) : "Opcional. Sin precio la prenda queda inactiva hasta que se lo pongas."}>
                <Input id="garment-price" type="number" min={0} step={100} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Ej. 129900" />
              </Field>
              <Field label="Categoría" htmlFor="garment-category" hint="Opcional.">
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="garment-category" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {!hasGeneral ? <SelectItem value={DEFAULT_CATEGORY}>{DEFAULT_CATEGORY_NAME}</SelectItem> : null}
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={nameKey(c.name) === nameKey(DEFAULT_CATEGORY_NAME) ? DEFAULT_CATEGORY : c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          ) : null}

          {submitted && allIssues.length > 0 ? (
            <ul role="alert" className="space-y-1 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
              {[...new Set(allIssues)].map((issue) => <li key={issue}>{issue}</li>)}
            </ul>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <DemoNotice className="sm:max-w-sm" />
            <Button type="submit" disabled={pending} className="sm:min-w-44">
              {pending ? <Loader2 className="animate-spin" /> : null}
              {existing ? "Sumar al inventario" : "Guardar prenda"}{units > 0 ? ` · ${units} u.` : ""}
            </Button>
          </div>

          {last ? (
            <p className="flex items-center gap-2 text-sm text-success">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              <span>
                Listo: {last.name} (+{last.units} u.).{" "}
                {last.productId ? <Link href={`/products/${last.productId}`} className="font-medium underline">Ver producto</Link> : null}
              </span>
            </p>
          ) : null}
        </div>
      </form>
    </Section>
  )
}
