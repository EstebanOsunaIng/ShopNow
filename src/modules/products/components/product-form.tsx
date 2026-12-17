"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useFieldArray, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ImagePlus, Loader2, Plus, Trash2, Wand2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Field, describedBy } from "@/components/shared/field"
import { Section } from "@/components/shared/section"
import { PageHeader } from "@/components/shared/page-header"
import { GarmentArt } from "@/components/shared/garment-art"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useCollection } from "@/stores/demo-store"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { COLORS } from "@/mocks/catalog"
import { buildBarcode } from "@/mocks/catalog"
import { SIZE_ORDER, marginOf } from "../domain/variants"
import { formatMoney, formatPercent } from "@/lib/format"
import type { Product, Variant } from "@/types/domain"
import { cn } from "@/lib/utils"
import { PHOTO_ACCEPT, previewUrl, releasePreviews } from "@/lib/images"

const variantSchema = z.object({
  id: z.string().optional(),
  size: z.string().min(1),
  color: z.string().min(1, "Color requerido"),
  colorHex: z.string(),
  sku: z.string().min(3, "SKU requerido"),
  // Optional: garments entered from "Ingreso de prendas" have no barcode yet.
  barcode: z.string().regex(/^(\d{8,14})?$/, "8 a 14 dígitos"),
  minStock: z.number({ error: "Número" }).int().min(0, "No negativo"),
  initialStock: z.number({ error: "Número" }).int().min(0, "No negativo"),
})

const schema = z
  .object({
    name: z.string().min(3, "El nombre debe tener al menos 3 caracteres."),
    description: z.string().max(500, "Máximo 500 caracteres."),
    categoryId: z.string().min(1, "Selecciona una categoría."),
    sku: z.string().regex(/^[A-Z0-9-]{4,20}$/, "Usa de 4 a 20 caracteres: mayúsculas, números y guiones."),
    cost: z.number({ error: "Ingresa un valor." }).int().min(0, "No puede ser negativo."),
    price: z.number({ error: "Ingresa un valor." }).int().min(0, "No puede ser negativo."),
    status: z.enum(["active", "inactive"]),
    featured: z.boolean(),
    variants: z.array(variantSchema).min(1, "Agrega al menos una variante."),
  })
  // An inactive product may still have no price (garments entered without one).
  .refine((v) => (v.status === "inactive" && v.price === 0) || v.price >= 1000, { message: "El precio mínimo es $ 1.000.", path: ["price"] })
  .refine((v) => v.price === 0 || v.price > v.cost, { message: "El precio de venta debe ser mayor que el costo.", path: ["price"] })
  .refine((v) => new Set(v.variants.map((x) => `${x.color}|${x.size}`.toLowerCase())).size === v.variants.length, {
    message: "Hay variantes repetidas (mismo color y talla). Cambia el color de una de ellas.",
    path: ["variants"],
  })

type Values = z.infer<typeof schema>

const SIZE_GROUPS = [
  { label: "Ropa", sizes: ["XS", "S", "M", "L", "XL"] },
  { label: "Pantalón", sizes: ["6", "8", "10", "12", "14"] },
  { label: "Accesorio", sizes: ["Única"] },
]

function colorCode(color: string) {
  return color.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").slice(0, 3).toUpperCase()
}

interface ProductFormProps {
  product?: Product
  variants?: Variant[]
}

export function ProductForm({ product, variants: existingVariants = [] }: ProductFormProps) {
  const router = useRouter()
  const categories = useCollection("categories")
  const allVariants = useCollection("variants")
  const { run, pending } = useAction()
  const isEdit = Boolean(product)

  const { register, handleSubmit, control, setValue, getValues, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: product
      ? {
          name: product.name,
          description: product.description,
          categoryId: product.categoryId,
          sku: product.sku,
          cost: product.cost,
          price: product.price,
          status: product.status,
          featured: product.featured,
          variants: existingVariants.map((v) => ({ id: v.id, size: v.size, color: v.color, colorHex: v.colorHex, sku: v.sku, barcode: v.barcode, minStock: v.minStock, initialStock: 0 })),
        }
      : { name: "", description: "", categoryId: "", sku: "", cost: 0, price: 0, status: "active", featured: false, variants: [] },
  })
  const price = useWatch({ control, name: "price" })
  const cost = useWatch({ control, name: "cost" })
  const sku = useWatch({ control, name: "sku" })
  const watchedVariants = useWatch({ control, name: "variants" })
  const categoryId = useWatch({ control, name: "categoryId" })
  const status = useWatch({ control, name: "status" })
  const featured = useWatch({ control, name: "featured" })
  const { fields, append, remove, replace } = useFieldArray({ control, name: "variants", keyName: "key" })

  const [sizes, setSizes] = useState<string[]>(() => [...new Set(existingVariants.map((v) => v.size))])
  const [colors, setColors] = useState<string[]>(() => [...new Set(existingVariants.map((v) => v.color))])
  /** Photos chosen in this edit (uploaded when saving) and saved photos marked for removal. */
  const [newPhotos, setNewPhotos] = useState<File[]>([])
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([])
  const savedPhotos = (product?.images ?? []).filter((img) => img.url && !removedPhotos.includes(img.id))
  const fileRef = useRef<HTMLInputElement>(null)
  const [newCategory, setNewCategory] = useState<string | null>(null)
  const categoryAction = useAction()

  async function addCategory() {
    if (newCategory === null) return
    const created = await categoryAction.run(() => services.categories.create(newCategory), (c) => `Categoría “${c.name}” creada.`)
    if (created) {
      setValue("categoryId", created.id, { shouldValidate: true })
      setNewCategory(null)
    }
  }
  const margin = marginOf(Number(price) || 0, Number(cost) || 0)
  const glyph = product?.glyph ?? "shirt"
  const nextSerial = useMemo(() => allVariants.length + 500, [allVariants.length])

  /** Colour options: the palette plus any colour already used by this product (e.g. "Único"). */
  const colorOptions = useMemo(() => {
    const map = new Map<string, string>(Object.entries(COLORS))
    for (const v of watchedVariants ?? []) if (v?.color && !map.has(v.color)) map.set(v.color, v.colorHex)
    return [...map.entries()]
  }, [watchedVariants])
  const usedColors = useMemo(() => [...new Set((watchedVariants ?? []).map((v) => v?.color).filter(Boolean))], [watchedVariants])

  /** Keeps the colour chips in sync with the colours the rows actually use. */
  function syncColors() {
    setColors([...new Set(getValues("variants").map((v) => v.color))])
  }

  function setRowColor(index: number, color: string) {
    const hex = colorOptions.find(([name]) => name === color)?.[1] ?? "#cccccc"
    setValue(`variants.${index}.color`, color, { shouldDirty: true })
    setValue(`variants.${index}.colorHex`, hex, { shouldDirty: true })
    syncColors()
  }

  /** Changes every row of one colour at once (e.g. all "Único" sizes become "Negro"). */
  function replaceColor(from: string, to: string) {
    if (from === to) return
    getValues("variants").forEach((v, index) => {
      if (v.color === from) setRowColor(index, to)
    })
    toast.success(`Color cambiado: ${from} → ${to}`, { description: "Se guarda al pulsar Guardar cambios. Las existencias no cambian." })
  }

  function toggle(list: string[], value: string, set: (v: string[]) => void) {
    set(list.includes(value) ? list.filter((x) => x !== value) : [...list, value])
  }

  function generate() {
    if (sizes.length === 0 || colors.length === 0) {
      toast.error("Selecciona al menos una talla y un color.")
      return
    }
    const base = getValues("sku") || "SKU"
    const current = getValues("variants")
    const orderedSizes = [...sizes].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b))
    let serial = nextSerial
    const next = colors.flatMap((color) =>
      orderedSizes.map((size) => {
        const prev = current.find((v) => v.size === size && v.color === color)
        if (prev) return prev
        serial += 1
        return {
          size,
          color,
          colorHex: COLORS[color as keyof typeof COLORS] ?? "#cccccc",
          sku: `${base}-${colorCode(color)}-${size === "Única" ? "U" : size}`,
          barcode: buildBarcode(serial),
          minStock: size === "Única" ? 2 : 3,
          initialStock: 0,
        }
      }),
    )
    const dropped = current.filter((v) => !next.includes(v))
    replace(next)
    toast.success(`${next.length} variantes generadas`, { description: dropped.length ? `${dropped.length} combinaciones retiradas.` : undefined })
  }

  async function onSubmit(values: Values) {
    const saved = await run(
      async () => {
        const result = await services.products.save(
          {
            ...values,
            variants: values.variants.map((v) => ({ ...v, initialStock: v.id ? undefined : v.initialStock })),
          },
          product?.id ?? null,
        )
        if (newPhotos.length > 0 || removedPhotos.length > 0) {
          await services.products.updatePhotos(result.id, { add: newPhotos, remove: removedPhotos })
        }
        return result
      },
      isEdit ? "Producto actualizado" : "Producto creado",
    )
    if (saved) {
      // The page can stay mounted after navigating away (route state is preserved), so clear pending photo changes.
      releasePreviews(newPhotos)
      setNewPhotos([])
      setRemovedPhotos([])
    }
    if (saved) router.push(`/products/${saved.id}`)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, () => toast.error("Revisa los campos marcados."))} noValidate>
      <PageHeader
        title={isEdit ? `Editar ${product?.name}` : "Nuevo producto"}
        description={isEdit ? "Los cambios de precio no alteran ventas históricas: cada venta guarda su propio precio." : "Crea el producto con sus variantes por talla y color."}
        back={isEdit ? { href: `/products/${product?.id}`, label: "Volver al producto" } : { href: "/products", label: "Productos" }}
        actions={
          <>
            <Button variant="outline" asChild><Link href={isEdit ? `/products/${product?.id}` : "/products"}>Cancelar</Link></Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {isEdit ? "Guardar cambios" : "Crear producto"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Section title="Información general">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nombre" htmlFor="name" error={errors.name?.message} required className="sm:col-span-2">
                <Input {...describedBy("name", errors.name?.message)} {...register("name")} placeholder="Ej. Blusa Lino Aurora" />
              </Field>
              <Field label="Descripción" htmlFor="description" error={errors.description?.message} hint="Se muestra en la tienda virtual." className="sm:col-span-2">
                <Textarea rows={4} {...describedBy("description", errors.description?.message)} {...register("description")} />
              </Field>
              <Field label="Categoría" htmlFor="categoryId" error={errors.categoryId?.message} required>
                {newCategory === null ? (
                  <div className="flex gap-2">
                    <Select value={categoryId} onValueChange={(v) => setValue("categoryId", v, { shouldValidate: true })}>
                      <SelectTrigger id="categoryId" className="w-full" aria-invalid={errors.categoryId ? true : undefined}><SelectValue placeholder={categories.length ? "Selecciona" : "Crea tu primera categoría"} /></SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="icon" onClick={() => setNewCategory("")} aria-label="Nueva categoría" title="Nueva categoría"><Plus /></Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      autoFocus
                      aria-label="Nombre de la nueva categoría"
                      placeholder="Ej. Blusas"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); void addCategory() }
                        if (e.key === "Escape") setNewCategory(null)
                      }}
                    />
                    <Button type="button" onClick={() => void addCategory()} disabled={categoryAction.pending}>{categoryAction.pending ? <Loader2 className="animate-spin" /> : null}Crear</Button>
                    <Button type="button" variant="ghost" onClick={() => setNewCategory(null)}>Cancelar</Button>
                  </div>
                )}
              </Field>
              <Field label="SKU base" htmlFor="sku" error={errors.sku?.message} hint="Las variantes heredan este prefijo." required>
                <Input className="font-mono uppercase" {...describedBy("sku", errors.sku?.message)} {...register("sku", { setValueAs: (v: string) => v.toUpperCase().trim() })} placeholder="CO-BLU-010" />
              </Field>
            </div>
          </Section>

          <Section title="Precios" description="Valores en pesos colombianos, IVA incluido en el precio de venta.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Precio de compra (costo)" htmlFor="cost" error={errors.cost?.message} required>
                <Input type="number" inputMode="numeric" min={0} step={100} {...describedBy("cost", errors.cost?.message)} {...register("cost", { valueAsNumber: true })} />
              </Field>
              <Field label="Precio de venta" htmlFor="price" error={errors.price?.message} required>
                <Input type="number" inputMode="numeric" min={0} step={100} {...describedBy("price", errors.price?.message)} {...register("price", { valueAsNumber: true })} />
              </Field>
              <div className="rounded-md bg-muted/60 px-3 py-2">
                <p className="text-xs text-muted-foreground">Margen bruto por unidad</p>
                <p className={cn("tabular mt-0.5 text-lg font-semibold", margin < 0.3 && price > 0 && "text-warning")}>
                  {price > 0 ? formatPercent(margin) : "—"}
                </p>
                <p className="tabular text-xs text-muted-foreground">{price > 0 ? formatMoney((Number(price) || 0) - (Number(cost) || 0)) : "Ingresa precios"}</p>
              </div>
            </div>
          </Section>

          <Section title="Variantes" description="Cada combinación de talla y color tiene su propio SKU, código de barras y existencias.">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium">Tallas</legend>
                  <div className="space-y-2">
                    {SIZE_GROUPS.map((group) => (
                      <div key={group.label} className="flex flex-wrap items-center gap-1.5">
                        <span className="w-20 text-xs text-muted-foreground">{group.label}</span>
                        {group.sizes.map((s) => (
                          <button key={s} type="button" aria-pressed={sizes.includes(s)} onClick={() => toggle(sizes, s, setSizes)} className={cn("h-7 min-w-9 rounded-md border px-2 text-xs transition-colors hover:bg-muted", sizes.includes(s) && "border-primary bg-accent text-accent-foreground")}>
                            {s}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium">Colores</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(COLORS).map(([name, hex]) => (
                      <button key={name} type="button" aria-pressed={colors.includes(name)} onClick={() => toggle(colors, name, setColors)} className={cn("inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors hover:bg-muted", colors.includes(name) && "border-primary bg-accent text-accent-foreground")}>
                        <span className="size-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: hex }} aria-hidden />
                        {name}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" onClick={generate}><Wand2 /> Generar combinaciones</Button>
                <span className="text-xs text-muted-foreground">{sizes.length} tallas × {colors.length} colores = {sizes.length * colors.length} variantes</span>
              </div>

              {errors.variants?.message || errors.variants?.root?.message ? (
                <p role="alert" className="text-xs text-danger">{errors.variants?.message ?? errors.variants?.root?.message}</p>
              ) : null}

              {fields.length > 0 && usedColors.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-muted/30 px-3 py-2">
                  <span className="text-xs font-medium">Cambiar color de todas las tallas</span>
                  {usedColors.map((color) => (
                    <div key={color} className="flex items-center gap-1.5 text-xs">
                      <span className="whitespace-nowrap text-muted-foreground">{color} →</span>
                      <ColorSelect value={color} options={colorOptions} onChange={(to) => replaceColor(color, to)} label={`Nuevo color para las variantes ${color}`} />
                    </div>
                  ))}
                </div>
              ) : null}

              {fields.length > 0 ? (
                <div className="relative overflow-x-auto rounded-md border">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                      <tr>
                        <th className="px-3 py-2 font-medium">Color · talla</th>
                        <th className="px-3 py-2 font-medium">SKU</th>
                        <th className="px-3 py-2 font-medium">Código de barras</th>
                        <th className="px-3 py-2 font-medium">Mínimo</th>
                        <th className="px-3 py-2 font-medium">Stock inicial</th>
                        <th className="px-3 py-2"><span className="sr-only">Quitar</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {fields.map((field, index) => {
                        const err = errors.variants?.[index]
                        const existing = existingVariants.find((v) => v.id === watchedVariants[index]?.id)
                        return (
                          <tr key={field.key}>
                            <td className="px-3 py-2">
                              <span className="flex items-center gap-2 whitespace-nowrap">
                                <ColorSelect value={watchedVariants[index]?.color ?? field.color} options={colorOptions} onChange={(to) => setRowColor(index, to)} label={`Color de la talla ${field.size}`} />
                                <span>· {field.size}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2"><Input aria-label={`SKU ${field.color} ${field.size}`} aria-invalid={err?.sku ? true : undefined} className="h-8 font-mono text-xs" {...register(`variants.${index}.sku`)} /></td>
                            <td className="px-3 py-2"><Input aria-label={`Código de barras ${field.color} ${field.size}`} aria-invalid={err?.barcode ? true : undefined} className="h-8 font-mono text-xs" {...register(`variants.${index}.barcode`)} />{err?.barcode ? <span className="text-[11px] text-danger">{err.barcode.message}</span> : null}</td>
                            <td className="px-3 py-2"><Input type="number" min={0} aria-label="Stock mínimo" className="h-8 w-20" {...register(`variants.${index}.minStock`, { valueAsNumber: true })} /></td>
                            <td className="px-3 py-2">
                              {existing ? (
                                <span className="text-xs text-muted-foreground">{existing.stock} u. actuales</span>
                              ) : (
                                <Input type="number" min={0} aria-label="Stock inicial" aria-invalid={err?.initialStock ? true : undefined} className="h-8 w-20" {...register(`variants.${index}.initialStock`, { valueAsNumber: true })} />
                              )}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(index)} aria-label={`Quitar ${field.color} ${field.size}`} disabled={Boolean(existing && existing.stock > 0)} title={existing && existing.stock > 0 ? "Tiene existencias: ajusta el inventario primero" : undefined}>
                                <Trash2 />
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Selecciona tallas y colores y pulsa <span className="font-medium text-foreground">Generar combinaciones</span>.
                  <div className="mt-3">
                    <Button type="button" size="sm" variant="outline" onClick={() => append({ size: "Única", color: "Negro", colorHex: COLORS.Negro, sku: `${sku || "SKU"}-NEG-U`, barcode: buildBarcode(nextSerial), minStock: 2, initialStock: 0 })}>
                      <Plus /> Agregar variante única
                    </Button>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">El stock inicial se registra como un movimiento de entrada para mantener la trazabilidad. Para modificar existencias de variantes ya creadas usa Inventario.</p>
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Estado">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="status">Activo</Label>
                  <p className="text-xs text-muted-foreground">Visible en POS y tienda virtual.</p>
                </div>
                <Switch id="status" checked={status === "active"} onCheckedChange={(v) => setValue("status", v ? "active" : "inactive")} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="featured">Destacado</Label>
                  <p className="text-xs text-muted-foreground">Aparece en el inicio de la tienda.</p>
                </div>
                <Switch id="featured" checked={featured} onCheckedChange={(v) => setValue("featured", v)} />
              </div>
            </div>
          </Section>
          <Section title="Galería" description="La primera foto es la principal. Los cambios se guardan al guardar el producto.">
            <div className="grid grid-cols-3 gap-2">
              {savedPhotos.map((img, i) => (
                <GalleryTile key={img.id} src={img.url!} label={i === 0 ? "Principal" : undefined} onRemove={() => setRemovedPhotos((r) => [...r, img.id])} />
              ))}
              {newPhotos.map((file, i) => (
                <GalleryTile
                  key={`${file.name}-${file.lastModified}-${i}`}
                  src={previewUrl(file)}
                  label={savedPhotos.length === 0 && i === 0 ? "Principal · nueva" : "Nueva"}
                  onRemove={() => {
                    releasePreviews([file])
                    setNewPhotos((all) => all.filter((f) => f !== file))
                  }}
                />
              ))}
              {savedPhotos.length === 0 && newPhotos.length === 0
                ? [...new Map(watchedVariants.map((v) => [v.color, v.colorHex])).entries()].map(([name, hex]) => (
                    <GarmentArt key={name} glyph={glyph} tone={hex} label={name} />
                  ))
                : null}
              <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground hover:bg-muted">
                <ImagePlus className="size-4" aria-hidden />
                Agregar
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={PHOTO_ACCEPT}
              multiple
              className="sr-only"
              aria-label="Seleccionar imágenes"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"))
                const tooBig = files.filter((f) => f.size > 25 * 1024 * 1024)
                if (tooBig.length > 0) toast.error(`${tooBig.length === 1 ? "Una imagen supera" : `${tooBig.length} imágenes superan`} 25 MB y no se agregó.`)
                setNewPhotos((all) => [...all, ...files.filter((f) => !tooBig.includes(f))])
                e.target.value = ""
              }}
            />
            {newPhotos.length > 0 || removedPhotos.length > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">Cambios sin guardar: {[newPhotos.length ? `${newPhotos.length} por subir` : "", removedPhotos.length ? `${removedPhotos.length} por quitar` : ""].filter(Boolean).join(" · ")}.</p>
            ) : null}
            <DemoNotice className="mt-3" />
          </Section>
        </div>
      </div>
    </form>
  )
}

function ColorSelect({ value, options, onChange, label }: { value: string; options: [string, string][]; onChange: (color: string) => void; label: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" aria-label={label} className="h-8 min-w-32 gap-2">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([name, hex]) => (
          <SelectItem key={name} value={name}>
            <span className="size-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: hex }} aria-hidden />
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function GalleryTile({ src, label, onRemove }: { src: string; label?: string; onRemove: () => void }) {
  return (
    <div className="group relative">
      <GarmentArt glyph="shirt" tone="#d8cfc4" src={src} label={label} showLabel={Boolean(label)} />
      <Button type="button" size="icon-sm" variant="secondary" onClick={onRemove} aria-label="Quitar foto" className="absolute top-1 right-1 size-6 opacity-90">
        <X className="size-3.5" />
      </Button>
    </div>
  )
}
