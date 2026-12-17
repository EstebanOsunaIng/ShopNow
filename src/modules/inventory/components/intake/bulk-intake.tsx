"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Images, Loader2, RotateCcw, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Section } from "@/components/shared/section"
import { DemoNotice } from "@/components/shared/demo-notice"
import { GarmentArt } from "@/components/shared/garment-art"
import { DomainError } from "@/lib/errors"
import { formatMoney } from "@/lib/format"
import { PHOTO_ACCEPT, previewUrl, releasePreviews } from "@/lib/images"
import { cn } from "@/lib/utils"
import { findPhoto, matchDraft, nameKey, photoKey, validateDraft, type GarmentDraft, type IntakeResult, type ParsedSheet, type SheetGarment } from "../../domain/garment-intake"
import { downloadIntakeTemplate, readIntakeFile } from "../../application/intake-excel"
import { useGarmentIntake } from "../../application/use-garment-intake"

type Status = "new" | "restock" | "error"

interface PreviewRow {
  garment: SheetGarment
  photo: File | undefined
  status: Status
  issues: string[]
  warnings: string[]
  units: number
  productName?: string
}

/**
 * Bulk upload: Excel with one row per garment + the photos selected together.
 * Nothing is saved until the person reviews the preview and confirms.
 */
export function BulkIntake() {
  const { catalog, resolveCategories, submit } = useGarmentIntake()
  const [file, setFile] = useState<File | null>(null)
  const [sheet, setSheet] = useState<ParsedSheet | null>(null)
  const [reading, setReading] = useState(false)
  const [photos, setPhotos] = useState(new Map<string, File>())
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [results, setResults] = useState<IntakeResult[] | null>(null)
  const [downloading, setDownloading] = useState(false)
  /** Preview as it was when the upload started (the catalog changes afterwards). */
  const [snapshot, setSnapshot] = useState<PreviewRow[]>([])
  const excelInput = useRef<HTMLInputElement>(null)
  const photosInput = useRef<HTMLInputElement>(null)

  async function onExcel(selected: File | undefined) {
    if (!selected) return
    setReading(true)
    setResults(null)
    try {
      const parsed = await readIntakeFile(selected)
      setFile(selected)
      setSheet(parsed)
      if (parsed.error) toast.error(parsed.error)
    } catch (error) {
      toast.error(error instanceof DomainError ? error.message : "No pudimos leer el archivo.")
    } finally {
      setReading(false)
    }
  }

  function onPhotos(list: FileList | null) {
    if (!list) return
    const next = new Map(photos)
    for (const f of Array.from(list)) {
      if (!f.type.startsWith("image/")) continue
      const replaced = next.get(photoKey(f.name))
      if (replaced) releasePreviews([replaced])
      next.set(photoKey(f.name), f)
    }
    setPhotos(next)
    setResults(null)
  }

  const preview = useMemo<PreviewRow[]>(() => {
    if (!sheet || sheet.error) return []
    return sheet.garments.map((garment) => {
      const photo = findPhoto(garment, photos)
      const match = matchDraft(catalog, garment)
      const issues = [...new Set([...garment.issues, ...(garment.issues.length ? [] : validateDraft(garment)), ...match.issues])]
      const warnings: string[] = []
      if (!photo && !match.product) warnings.push(garment.imageName ? `No se encontró la foto "${garment.imageName}".` : "Sin foto.")
      if (match.product && garment.price !== null && garment.price !== match.product.price) warnings.push("La prenda ya existe: el precio del Excel no cambia el actual.")
      if (!match.product && !garment.price) warnings.push("Sin precio: quedará inactiva.")
      const status: Status = issues.length > 0 ? "error" : match.product ? "restock" : "new"
      return { garment, photo, status, issues, warnings, units: garment.sizes.reduce((acc, s) => acc + s.quantity, 0), productName: match.product?.name }
    })
  }, [sheet, photos, catalog])

  const valid = preview.filter((r) => r.status !== "error")
  const errors = preview.length - valid.length
  const totalUnits = valid.reduce((acc, r) => acc + r.units, 0)
  const usedPhotos = new Set(preview.map((r) => r.photo).filter(Boolean))
  const unusedPhotos = [...photos.values()].filter((p) => !usedPhotos.has(p))
  const running = progress !== null && results === null

  async function confirm() {
    if (valid.length === 0) return
    setProgress({ done: 0, total: valid.length })
    setSnapshot(preview)
    try {
      const newOnes = valid.filter((r) => r.status === "new")
      const categoryIds = await resolveCategories(newOnes.map((r) => r.garment.categoryName))
      const drafts: GarmentDraft[] = valid.map((r) => ({
        key: r.garment.key,
        name: r.garment.name,
        sizes: r.garment.sizes,
        price: r.garment.price,
        categoryId: categoryIds.get(nameKey(r.garment.categoryName)) ?? "",
        photo: r.photo ?? null,
      }))
      const out = await submit(drafts, (done) => setProgress({ done, total: drafts.length }))
      setResults(out)
      const ok = out.filter((r) => r.ok)
      if (ok.length === out.length) toast.success(`${ok.length} prendas cargadas (${ok.reduce((a, r) => a + r.units, 0)} u.)`)
      else toast.warning(`${ok.length} de ${out.length} prendas cargadas. Revisa las que fallaron.`)
    } catch (error) {
      setProgress(null)
      toast.error(error instanceof DomainError ? error.message : "No se pudo completar el cargue. Revisa tu conexión e intenta de nuevo.")
    }
  }

  function clearPhotos() {
    releasePreviews(photos.values())
    setPhotos(new Map())
  }

  function reset() {
    setFile(null)
    setSheet(null)
    clearPhotos()
    setProgress(null)
    setResults(null)
  }

  async function template() {
    setDownloading(true)
    try {
      await downloadIntakeTemplate()
    } catch {
      toast.error("No se pudo generar el borrador de Excel.")
    } finally {
      setDownloading(false)
    }
  }

  if (results) return <BulkResults results={results} preview={snapshot} onReset={reset} />

  return (
    <div className="space-y-4">
      <Section
        title="Cargue masivo desde Excel"
        description="Una fila por prenda con su nombre, la foto (nombre del archivo) y las unidades de cada talla."
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <StepCard
            step={1}
            icon={Download}
            title="Descarga el borrador"
            detail="Excel con las columnas listas, dos filas de ejemplo e instrucciones. Llénalo y guárdalo."
            done={false}
            action={
              <Button type="button" variant={file ? "outline" : "default"} size="sm" onClick={template} disabled={downloading}>
                {downloading ? <Loader2 className="animate-spin" /> : <Download />} Descargar borrador de Excel
              </Button>
            }
          />
          <StepCard
            step={2}
            icon={FileSpreadsheet}
            title={file ? file.name : "Sube el Excel"}
            detail={sheet && !sheet.error ? `${sheet.garments.length} prendas encontradas` : "El borrador ya lleno (.xlsx)."}
            done={Boolean(sheet && !sheet.error)}
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => excelInput.current?.click()} disabled={reading || running}>
                {reading ? <Loader2 className="animate-spin" /> : null}
                {file ? "Cambiar archivo" : "Elegir Excel"}
              </Button>
            }
            onDropFiles={(files) => onExcel(files[0])}
          />
          <StepCard
            step={3}
            icon={Images}
            title={photos.size > 0 ? `${photos.size} fotos seleccionadas` : "Agrega las fotos"}
            detail={photos.size > 0 ? `${usedPhotos.size} coinciden con el Excel${unusedPhotos.length ? ` · ${unusedPhotos.length} sin usar` : ""}` : "Selecciona todas a la vez. Se relacionan por el nombre del archivo."}
            done={photos.size > 0}
            action={
              <div className="flex gap-2">
                {photos.size > 0 ? <Button type="button" variant="ghost" size="sm" onClick={clearPhotos} disabled={running}>Quitar</Button> : null}
                <Button type="button" variant="outline" size="sm" onClick={() => photosInput.current?.click()} disabled={running}>{photos.size > 0 ? "Agregar más" : "Elegir fotos"}</Button>
              </div>
            }
            onDropFiles={(files) => onPhotos(files)}
          />
        </div>
        <input ref={excelInput} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onExcel(e.target.files?.[0]); e.target.value = "" }} />
        <input ref={photosInput} type="file" accept={PHOTO_ACCEPT} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { onPhotos(e.target.files); e.target.value = "" }} />
        {sheet?.error ? <p role="alert" className="mt-3 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{sheet.error}</p> : null}
        {sheet && sheet.ignored.length > 0 ? <p className="mt-3 text-xs text-muted-foreground">Columnas ignoradas: {sheet.ignored.join(", ")}.</p> : null}
      </Section>

      {preview.length > 0 ? (
        <Section
          title="Vista previa"
          description={`${valid.length} listas para cargar${errors ? ` · ${errors} con errores (no se cargarán)` : ""} · ${totalUnits} unidades`}
          flush
        >
          <ul className="divide-y">
            {preview.map((row) => (
              <li key={row.garment.key} className={cn("flex gap-3 px-4 py-3", row.status === "error" && "bg-danger/5")}>
                <div className="size-14 shrink-0">
                  {row.photo ? (
                    <GarmentArt glyph="shirt" tone="#d8cfc4" src={previewUrl(row.photo)} label={row.garment.name} className="size-14" />
                  ) : (
                    <div className="flex size-14 items-center justify-center rounded-md border border-dashed text-[10px] text-muted-foreground">Sin foto</div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium">{row.garment.name || "(sin nombre)"}</p>
                    <StatusPill status={row.status} />
                    <span className="text-xs text-muted-foreground">Fila {row.garment.rows.join(", ")}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {row.garment.sizes.map((s) => `${s.size}: ${s.quantity}`).join(" · ") || "Sin tallas"}
                    {row.units ? ` · ${row.units} u.` : ""}
                    {row.status === "new" && row.garment.price ? ` · ${formatMoney(row.garment.price)}` : ""}
                    {row.status === "new" && row.garment.categoryName ? ` · ${row.garment.categoryName}` : ""}
                    {row.status === "restock" ? ` · se suma a "${row.productName}"` : ""}
                  </p>
                  {row.issues.map((issue) => <p key={issue} className="text-xs text-danger">{issue}</p>)}
                  {row.warnings.map((w) => <p key={w} className="text-xs text-warning">{w}</p>)}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
            {running ? (
              <div className="w-full space-y-1.5 sm:max-w-sm" aria-live="polite">
                <Progress value={(progress.done / progress.total) * 100} aria-label="Progreso del cargue" />
                <p className="text-xs text-muted-foreground">Guardando {progress.done} de {progress.total}… No cierres esta página.</p>
              </div>
            ) : (
              <DemoNotice className="sm:max-w-md" />
            )}
            <Button type="button" onClick={confirm} disabled={running || valid.length === 0}>
              {running ? <Loader2 className="animate-spin" /> : null}
              Cargar {valid.length} {valid.length === 1 ? "prenda" : "prendas"}
            </Button>
          </div>
        </Section>
      ) : null}
    </div>
  )
}

function StatusPill({ status }: { status: Status }) {
  const map = {
    new: { label: "Nueva", className: "bg-success/10 text-success" },
    restock: { label: "Suma stock", className: "bg-info-soft text-info" },
    error: { label: "Con errores", className: "bg-danger/10 text-danger" },
  }[status]
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", map.className)}>{map.label}</span>
}

interface StepCardProps {
  step: number
  icon: React.ComponentType<{ className?: string }>
  title: string
  detail: string
  done: boolean
  action: React.ReactNode
  /** Steps that accept files by drag and drop. */
  onDropFiles?: (files: FileList) => void
}

function StepCard({ step, icon: Icon, title, detail, done, action, onDropFiles }: StepCardProps) {
  const [dragging, setDragging] = useState(false)
  return (
    <div
      onDragOver={(e) => {
        if (!onDropFiles) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (!onDropFiles) return
        e.preventDefault()
        setDragging(false)
        if (e.dataTransfer.files.length) onDropFiles(e.dataTransfer.files)
      }}
      className={cn("flex flex-col gap-3 rounded-lg border border-dashed p-4 transition-colors", dragging && "border-primary bg-accent", done && "border-solid")}
    >
      <div className="flex items-start gap-3">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold", done && "bg-success/15 text-success")}>
          {done ? <CheckCircle2 className="size-4" aria-hidden /> : step}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium"><Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />{title}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
      </div>
      <div className="flex justify-end">{action}</div>
    </div>
  )
}

function BulkResults({ results, preview, onReset }: { results: IntakeResult[]; preview: PreviewRow[]; onReset: () => void }) {
  const ok = results.filter((r) => r.ok)
  const failed = results.filter((r) => !r.ok)
  const warned = ok.filter((r) => r.warning)
  const skipped = preview.filter((r) => r.status === "error")
  const rowsOf = (key: string) => preview.find((r) => r.garment.key === key)?.garment.rows.join(", ")
  return (
    <Section title="Cargue terminado" description={`${ok.length} prendas guardadas · ${ok.reduce((a, r) => a + r.units, 0)} unidades ingresadas`}>
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="size-4" aria-hidden /> {ok.length} de {results.length} prendas quedaron en el inventario.</p>
        {failed.length > 0 ? (
          <ResultList icon={XCircle} tone="text-danger" title={`${failed.length} no se pudieron guardar`} items={failed.map((r) => ({ key: r.key, text: `Fila ${rowsOf(r.key)} · ${r.name}: ${r.error}` }))} />
        ) : null}
        {warned.length > 0 ? (
          <ResultList icon={AlertTriangle} tone="text-warning" title={`${warned.length} se guardaron con avisos`} items={warned.map((r) => ({ key: r.key, text: `${r.name}: ${r.warning}` }))} />
        ) : null}
        {skipped.length > 0 ? (
          <ResultList icon={AlertTriangle} tone="text-muted-foreground" title={`${skipped.length} filas con errores no se cargaron`} items={skipped.map((r) => ({ key: r.garment.key, text: `Fila ${r.garment.rows.join(", ")} · ${r.garment.name || "(sin nombre)"}: ${r.issues[0]}` }))} />
        ) : null}
        <p className="text-xs text-muted-foreground">Corrige las filas con problema en tu Excel y súbelo de nuevo: las prendas que ya se guardaron sumarían unidades otra vez, así que deja en el archivo solo las que faltan.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onReset}><RotateCcw /> Nuevo cargue</Button>
          <Button type="button" variant="outline" asChild><Link href="/inventory">Ver existencias</Link></Button>
        </div>
      </div>
    </Section>
  )
}

function ResultList({ icon: Icon, tone, title, items }: { icon: React.ComponentType<{ className?: string }>; tone: string; title: string; items: { key: string; text: string }[] }) {
  return (
    <div className="space-y-1.5">
      <p className={cn("flex items-center gap-2 text-sm font-medium", tone)}><Icon className="size-4" aria-hidden /> {title}</p>
      <ul className="space-y-1 rounded-md border p-3 text-xs">
        {items.map((item) => <li key={item.key}>{item.text}</li>)}
      </ul>
    </div>
  )
}
