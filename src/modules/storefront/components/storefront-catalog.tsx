"use client"

import { useMemo, useState } from "react"
import { SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { SearchInput } from "@/components/shared/search-input"
import { EmptyState } from "@/components/shared/empty-state"
import { normalize } from "@/lib/search"
import { formatMoney } from "@/lib/format"
import { SIZE_ORDER } from "@/modules/products/domain/variants"
import { EMPTY_FILTERS, filterCatalog, type CatalogFilters } from "../domain/catalog"
import { useStorefront } from "./use-storefront"
import { ProductCard } from "./product-card"
import { productGridClass } from "./product-grid"
import { cn } from "@/lib/utils"

const PRICE_RANGES = [
  { id: "lt100", label: "Hasta $ 100.000", min: null, max: 100000 },
  { id: "100-200", label: "$ 100.000 – $ 200.000", min: 100000, max: 200000 },
  { id: "gt200", label: "Más de $ 200.000", min: 200000, max: null },
]

const FEW_PRODUCTS = 4
const plural = (n: number) => `${n} ${n === 1 ? "producto" : "productos"}`

export function StorefrontCatalog({ slug, initialCategory }: { slug: string; initialCategory?: string }) {
  const { store, products, variants, categories, availability } = useStorefront(slug)
  const [filters, setFilters] = useState<CatalogFilters>(() => ({ ...EMPTY_FILTERS, categoryId: categories.find((c) => c.slug === initialCategory)?.id ?? null }))
  const [mobileOpen, setMobileOpen] = useState(false)

  // Con pocas prendas los filtros sobran: se ocultan y el catálogo usa todo el ancho.
  const fewProducts = products.length <= FEW_PRODUCTS
  const results = useMemo(() => filterCatalog(products, variants, filters, normalize), [products, variants, filters])
  const sizes = useMemo(() => [...new Set(variants.map((v) => v.size))].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)), [variants])
  const colors = useMemo(() => [...new Map(variants.map((v) => [v.color, v.colorHex])).entries()], [variants])
  if (!store) return null

  const activeCount = (filters.categoryId ? 1 : 0) + filters.sizes.length + filters.colors.length + (filters.minPrice !== null || filters.maxPrice !== null ? 1 : 0)
  const toggle = (key: "sizes" | "colors", value: string) => setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value] }))
  const priceId = PRICE_RANGES.find((r) => r.min === filters.minPrice && r.max === filters.maxPrice)?.id

  const panel = (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Categoría</legend>
        <div className="flex flex-col items-start gap-1">
          <button type="button" onClick={() => setFilters((f) => ({ ...f, categoryId: null }))} className={cn("text-sm text-foreground/75 hover:text-foreground", !filters.categoryId && "font-medium text-foreground underline underline-offset-4")}>Todas</button>
          {categories.map((c) => (
            <button key={c.id} type="button" onClick={() => setFilters((f) => ({ ...f, categoryId: c.id }))} className={cn("text-sm text-foreground/75 hover:text-foreground", filters.categoryId === c.id && "font-medium text-foreground underline underline-offset-4")}>{c.name}</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Talla</legend>
        <div className="flex flex-wrap gap-1.5">
          {sizes.map((s) => (
            <button key={s} type="button" aria-pressed={filters.sizes.includes(s)} onClick={() => toggle("sizes", s)} className={cn("h-8 min-w-10 rounded-md border border-foreground/10 bg-card px-2 text-xs hover:border-foreground/30", filters.sizes.includes(s) && "border-[var(--brand)] bg-[var(--brand)] text-white")}>{s}</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Color</legend>
        <div className="flex flex-wrap gap-2">
          {colors.map(([name, hex]) => (
            <button key={name} type="button" aria-pressed={filters.colors.includes(name)} aria-label={name} title={name} onClick={() => toggle("colors", name)} className={cn("size-7 rounded-full ring-1 ring-foreground/15 ring-offset-2 ring-offset-background", filters.colors.includes(name) && "ring-2 ring-[var(--brand)]")} style={{ backgroundColor: hex }} />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Precio</legend>
        <div className="space-y-1.5">
          {PRICE_RANGES.map((r) => (
            <label key={r.id} className="flex items-center gap-2 text-sm">
              <input type="radio" name="price" className="accent-[var(--brand)]" checked={priceId === r.id} onChange={() => setFilters((f) => ({ ...f, minPrice: r.min, maxPrice: r.max }))} />
              {r.label}
            </label>
          ))}
          <div className="flex items-end gap-2 pt-1">
            <div className="space-y-1"><Label htmlFor="pmin" className="text-xs text-muted-foreground">Mín.</Label><Input id="pmin" type="number" min={0} step={10000} className="h-8 bg-card" value={filters.minPrice ?? ""} onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value === "" ? null : Number(e.target.value) }))} /></div>
            <div className="space-y-1"><Label htmlFor="pmax" className="text-xs text-muted-foreground">Máx.</Label><Input id="pmax" type="number" min={0} step={10000} className="h-8 bg-card" value={filters.maxPrice ?? ""} onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value === "" ? null : Number(e.target.value) }))} /></div>
          </div>
          {filters.minPrice !== null && filters.maxPrice !== null && filters.minPrice > filters.maxPrice ? <p className="text-xs text-danger">El mínimo supera al máximo.</p> : null}
        </div>
      </fieldset>
      {activeCount > 0 ? <Button variant="outline" size="sm" onClick={() => setFilters((f) => ({ ...EMPTY_FILTERS, query: f.query, sort: f.sort }))}><X /> Limpiar filtros</Button> : null}
    </div>
  )

  const category = categories.find((c) => c.id === filters.categoryId)

  return (
    <div className="shop-container py-8">
      <h1 className="font-display text-3xl font-semibold">{category?.name ?? "Catálogo"}</h1>
      <p className="mt-1 text-sm text-foreground/75">{category?.description ?? `Todas las prendas de ${store.name}.`}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={filters.query} onChange={(query) => setFilters((f) => ({ ...f, query }))} placeholder="Buscar prendas" className="bg-card sm:w-72" />
        {fewProducts ? null : <Button variant="outline" className="lg:hidden" onClick={() => setMobileOpen(true)}><SlidersHorizontal /> Filtros{activeCount ? ` (${activeCount})` : ""}</Button>}
        <div className="flex items-center gap-2 sm:ml-auto">
          <span className="text-sm text-muted-foreground">{plural(results.length)}</span>
          <Select value={filters.sort} onValueChange={(v) => setFilters((f) => ({ ...f, sort: v as CatalogFilters["sort"] }))}>
            <SelectTrigger className="w-44 bg-card" aria-label="Ordenar"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">Destacados</SelectItem>
              <SelectItem value="newest">Más recientes</SelectItem>
              <SelectItem value="price-asc">Precio: menor a mayor</SelectItem>
              <SelectItem value="price-desc">Precio: mayor a menor</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className={cn("mt-6 grid grid-cols-1 gap-8", !fewProducts && "lg:grid-cols-[200px_1fr] 2xl:grid-cols-[240px_1fr]")}>
        {fewProducts ? null : <aside className="hidden lg:block" aria-label="Filtros">{panel}</aside>}
        <div>
          {results.length === 0 ? (
            <EmptyState title="No encontramos prendas con esos filtros" description="Prueba quitando algún filtro." action={<Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>Ver todo</Button>} />
          ) : (
            <div className={productGridClass(results.length)}>
              {results.map((p) => <ProductCard key={p.id} product={p} variants={variants.filter((v) => v.productId === p.id)} availability={availability} slug={slug} />)}
            </div>
          )}
        </div>
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-xl bg-background">
          <SheetHeader><SheetTitle>Filtros</SheetTitle><SheetDescription>{plural(results.length)} · desde {formatMoney(Math.min(...products.map((p) => p.price)))}</SheetDescription></SheetHeader>
          <div className="px-4">{panel}</div>
          <SheetFooter><Button className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" onClick={() => setMobileOpen(false)}>Ver {plural(results.length)}</Button></SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
