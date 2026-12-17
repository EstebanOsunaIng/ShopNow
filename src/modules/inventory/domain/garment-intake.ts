import type { Category, Product, Variant } from "@/types/domain"
import type { ProductInput } from "@/services/mock/commerce"
import { SIZE_ORDER } from "@/modules/products/domain/variants"

/**
 * Garment intake: the quick way to put clothes into inventory with only a
 * photo, a name and units per size. Used by the single-garment form and by the
 * Excel bulk upload. Everything here is pure so it can be unit tested and
 * shared by the demo and Supabase adapters.
 *
 * Rules:
 * - A name that matches an existing product (ignoring case and accents) adds
 *   stock to it instead of creating a duplicate. New sizes become new variants.
 * - New products get an automatic SKU, colour "Único" and the chosen category.
 * - A product without price is created inactive (not sold, not in the store)
 *   until someone sets its price in Productos.
 */

export const DEFAULT_COLOR = { name: "Único", hex: "#d8cfc4" }
export const DEFAULT_CATEGORY_NAME = "General"
export const INTAKE_REASON = "Ingreso de prendas"
export const MAX_BULK_ROWS = 500
/** Sizes offered as quick buttons; any other text is accepted too. */
export const QUICK_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Única"]

export interface SizeQuantity {
  size: string
  quantity: number
}

/** One garment to bring into inventory (from the form or from one Excel row). */
export interface GarmentDraft {
  /** Stable id in the UI list (row number for Excel). */
  key: string
  name: string
  sizes: SizeQuantity[]
  /** Sale price in COP; null = not provided. */
  price: number | null
  categoryId: string
  photo: Blob | null
}

export type IntakePlan =
  | { kind: "create"; key: string; name: string; units: number; photo: Blob | null; product: ProductInput }
  | {
      kind: "restock"
      key: string
      name: string
      units: number
      productId: string
      /** Only attached when the product still has no photo. */
      photo: Blob | null
      /** Product with its new sizes appended (null when every size already exists). */
      product: ProductInput | null
      /** Units for sizes that already exist. */
      entries: { variantId: string; quantity: number }[]
    }

export interface IntakeResult {
  key: string
  name: string
  ok: boolean
  units: number
  productId?: string
  error?: string
  /** Saved, but something secondary failed (e.g. the photo upload). */
  warning?: string
}

export interface Catalog {
  products: Product[]
  variants: Variant[]
  categories: Category[]
}

/* ------------------------------------------------------------------ */
/* Normalisation                                                        */
/* ------------------------------------------------------------------ */

function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim()
}

/** Name comparison key: "  Camisa  LINO " and "camisa lino" are the same garment. */
export function nameKey(name: string): string {
  return fold(name)
}

/** "s" → "S", "unica" → "Única", "8.0" → "8". Returns "" when empty. */
export function normalizeSize(raw: string): string {
  const text = raw.replace(/\s+/g, " ").trim()
  if (!text) return ""
  const folded = fold(text)
  if (["u", "tu", "unica", "unico", "talla unica"].includes(folded)) return "Única"
  if (/^\d+([.,]0+)?$/.test(text)) return String(parseInt(text, 10))
  return /^[a-z0-9]+$/i.test(text) ? text.toUpperCase() : text
}

export function sortSizes<T extends { size: string }>(list: T[]): T[] {
  const rank = (s: string) => {
    const i = SIZE_ORDER.indexOf(s)
    if (i >= 0) return i
    if (s === "XXL") return SIZE_ORDER.indexOf("XL") + 0.5
    return SIZE_ORDER.length + (Number.isFinite(Number(s)) ? Number(s) / 1000 : 1)
  }
  return [...list].sort((a, b) => rank(a.size) - rank(b.size))
}

/** Photo matching key for a file name or an Excel "Imagen" cell: "Fotos/Camisa Azul.JPG" → "camisa-azul". */
export function photoKey(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? ""
  return fold(base.replace(/\.(jpe?g|png|webp|avif|heic|heif|gif)$/i, "")).replace(/[\s_]+/g, "-")
}

/* ------------------------------------------------------------------ */
/* Validation and matching                                              */
/* ------------------------------------------------------------------ */

/** Problems that block saving the garment. */
export function validateDraft(draft: Pick<GarmentDraft, "name" | "sizes" | "price">): string[] {
  const issues: string[] = []
  const name = draft.name.trim()
  if (!name) issues.push("Falta el nombre de la prenda.")
  else if (name.length > 160) issues.push("El nombre es muy largo (máximo 160 caracteres).")
  if (draft.sizes.length === 0) issues.push("Indica al menos una talla con cantidad.")
  const seen = new Set<string>()
  for (const s of draft.sizes) {
    if (!s.size) issues.push("Hay una cantidad sin talla.")
    else if (s.size.length > 20) issues.push(`La talla "${s.size}" es muy larga.`)
    else if (seen.has(s.size)) issues.push(`La talla ${s.size} está repetida.`)
    seen.add(s.size)
    if (!Number.isInteger(s.quantity) || s.quantity <= 0) issues.push(`La cantidad de la talla ${s.size || "?"} debe ser un número entero mayor que cero.`)
  }
  if (draft.price !== null && (!Number.isFinite(draft.price) || draft.price < 0)) issues.push("El precio no es válido.")
  return issues
}

export interface DraftMatch {
  product: Product | null
  /** Sizes that already exist in the matched product. */
  existing: { size: string; quantity: number; variant: Variant }[]
  /** Sizes that will be created. */
  added: SizeQuantity[]
  /** Problems with the match (blocks saving). */
  issues: string[]
}

/** Finds the product a draft refers to and splits its sizes into existing and new ones. */
export function matchDraft(catalog: Catalog, draft: Pick<GarmentDraft, "name" | "sizes">): DraftMatch {
  const key = nameKey(draft.name)
  const product = key ? catalog.products.find((p) => nameKey(p.name) === key) ?? null : null
  if (!product) return { product: null, existing: [], added: draft.sizes, issues: [] }
  const variants = catalog.variants.filter((v) => v.productId === product.id)
  const colors = new Set(variants.map((v) => v.color))
  const existing: DraftMatch["existing"] = []
  const added: SizeQuantity[] = []
  const issues: string[] = []
  for (const s of draft.sizes) {
    const sameSize = variants.filter((v) => v.size.toLowerCase() === s.size.toLowerCase())
    if (sameSize.length === 1) existing.push({ ...s, variant: sameSize[0] })
    else if (sameSize.length > 1) issues.push(`"${product.name}" tiene la talla ${s.size} en varios colores. Registra esas unidades en Entradas, eligiendo el color.`)
    else if (colors.size > 1) issues.push(`"${product.name}" tiene varios colores. Agrega la talla ${s.size} desde Productos, eligiendo el color.`)
    else added.push(s)
  }
  return { product, existing, added, issues }
}

/* ------------------------------------------------------------------ */
/* Planning                                                             */
/* ------------------------------------------------------------------ */

function skuPart(size: string): string {
  return fold(size).replace(/[^a-z0-9]/g, "").toUpperCase() || "U"
}

/** Readable automatic SKU: "Camisa de lino azul" → "CAM-LIN-AZU-7K2P". */
export function generateSku(name: string, taken: Set<string>, random: () => number = Math.random): string {
  const words = fold(name).replace(/[^a-z0-9 ]/g, " ").split(" ").filter((w) => w.length > 2 || /\d/.test(w))
  const base = (words.slice(0, 3).map((w) => w.slice(0, 3).toUpperCase()).join("-") || "PRD").slice(0, 40)
  for (;;) {
    const suffix = Math.floor(random() * 36 ** 4).toString(36).toUpperCase().padStart(4, "0")
    const sku = `${base}-${suffix}`
    if (!taken.has(sku.toLowerCase())) {
      taken.add(sku.toLowerCase())
      return sku
    }
  }
}

function existingProductInput(product: Product, variants: Variant[]): ProductInput {
  return {
    name: product.name,
    description: product.description,
    categoryId: product.categoryId,
    sku: product.sku,
    price: product.price,
    cost: product.cost,
    status: product.status,
    featured: product.featured,
    variants: variants.map((v) => ({ id: v.id, size: v.size, color: v.color, colorHex: v.colorHex, sku: v.sku, barcode: v.barcode, minStock: v.minStock })),
  }
}

/**
 * Turns validated drafts into the operations the adapters run.
 * `takenSkus` is shared across a batch so generated SKUs never collide.
 */
export function planDraft(catalog: Catalog, draft: GarmentDraft, takenSkus: Set<string>): IntakePlan {
  const units = draft.sizes.reduce((acc, s) => acc + s.quantity, 0)
  const name = draft.name.trim().replace(/\s+/g, " ")
  const match = matchDraft(catalog, draft)
  if (!match.product) {
    const sku = generateSku(name, takenSkus)
    return {
      kind: "create",
      key: draft.key,
      name,
      units,
      photo: draft.photo,
      product: {
        name,
        description: "",
        categoryId: draft.categoryId,
        sku,
        price: draft.price ?? 0,
        cost: 0,
        status: draft.price && draft.price > 0 ? "active" : "inactive",
        featured: false,
        variants: sortSizes(draft.sizes).map((s) => ({
          size: s.size, color: DEFAULT_COLOR.name, colorHex: DEFAULT_COLOR.hex, sku: `${sku}-${skuPart(s.size)}`, barcode: "", minStock: 0, initialStock: s.quantity,
        })),
      },
    }
  }
  const product = match.product
  const variants = catalog.variants.filter((v) => v.productId === product.id)
  const color = variants[0] ? { name: variants[0].color, hex: variants[0].colorHex } : DEFAULT_COLOR
  let input: ProductInput | null = null
  if (match.added.length > 0) {
    input = existingProductInput(product, variants)
    const skus = new Set(catalog.variants.map((v) => v.sku.toLowerCase()))
    for (const s of match.added) {
      let sku = `${product.sku}-${skuPart(s.size)}`.slice(0, 60)
      for (let n = 2; skus.has(sku.toLowerCase()); n++) sku = `${product.sku}-${skuPart(s.size)}-${n}`.slice(0, 60)
      skus.add(sku.toLowerCase())
      input.variants.push({ size: s.size, color: color.name, colorHex: color.hex, sku, barcode: "", minStock: 0, initialStock: s.quantity })
    }
  }
  const hasPhoto = product.images.some((img) => img.url)
  return {
    kind: "restock",
    key: draft.key,
    name: product.name,
    units,
    productId: product.id,
    photo: hasPhoto ? null : draft.photo,
    product: input,
    entries: match.existing.map((e) => ({ variantId: e.variant.id, quantity: e.quantity })),
  }
}

/* ------------------------------------------------------------------ */
/* Excel                                                                */
/* ------------------------------------------------------------------ */

export type CellValue = string | number | boolean | Date | null | undefined

export interface SheetGarment {
  key: string
  /** Spreadsheet row numbers (1-based, as Excel shows them). */
  rows: number[]
  name: string
  imageName: string
  sizes: SizeQuantity[]
  price: number | null
  categoryName: string
  issues: string[]
}

export interface ParsedSheet {
  garments: SheetGarment[]
  /** Error that prevents reading the file at all. */
  error?: string
  /** Columns that were not understood and were ignored. */
  ignored: string[]
}

const HEADERS = {
  name: ["nombre", "nombre prenda", "nombre de la prenda", "prenda", "producto", "nombre producto", "nombre del producto"],
  image: ["imagen", "foto", "fotografia", "archivo", "nombre imagen", "nombre de la imagen", "imagen (nombre del archivo)", "archivo de imagen"],
  price: ["precio", "precio de venta", "precio venta", "valor", "pvp"],
  category: ["categoria", "categoría"],
  size: ["talla", "tallas"],
  quantity: ["cantidad", "cantidad por talla", "unidades", "cant"],
}

function headerKind(raw: string): keyof typeof HEADERS | null {
  const h = fold(raw).replace(/[*:]/g, "").trim()
  for (const [kind, names] of Object.entries(HEADERS) as [keyof typeof HEADERS, string[]][]) {
    if (names.map(fold).includes(h)) return kind
  }
  return null
}

function cellText(value: CellValue): string {
  if (value === null || value === undefined) return ""
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).trim()
}

/** Reads a quantity or price cell. "" → null; "1.500" / "$ 129.900" → number. */
function cellNumber(value: CellValue): number | null | "invalid" {
  if (typeof value === "number") return value
  const text = cellText(value)
  if (!text) return null
  const cleaned = text.replace(/[$\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : "invalid"
}

function looksLikeSize(header: string): boolean {
  return header.length > 0 && header.length <= 12
}

/**
 * Understands two layouts:
 * - One row per garment with a column per size (the template):  Imagen | Nombre prenda | XS | S | M | …
 * - One row per size:  Imagen | Nombre prenda | Talla | Cantidad  (rows with the same name are grouped)
 * Optional columns: Precio, Categoría.
 */
export function parseIntakeSheet(data: CellValue[][]): ParsedSheet {
  const headerIndex = data.findIndex((row) => row.some((cell) => headerKind(cellText(cell)) === "name"))
  if (headerIndex < 0) return { garments: [], ignored: [], error: "No encontramos la columna \"Nombre prenda\". Usa el borrador de Excel o revisa que la primera fila tenga los títulos." }
  const header = data[headerIndex].map(cellText)
  const columns: { index: number; kind: keyof typeof HEADERS | "sizeColumn"; title: string }[] = []
  const ignored: string[] = []
  header.forEach((title, index) => {
    if (!title) return
    const kind = headerKind(title)
    if (kind) columns.push({ index, kind, title })
    else if (looksLikeSize(title)) columns.push({ index, kind: "sizeColumn", title: normalizeSize(title) })
    else ignored.push(title)
  })
  const col = (kind: keyof typeof HEADERS) => columns.find((c) => c.kind === kind)?.index
  const nameCol = col("name")!
  const imageCol = col("image")
  const priceCol = col("price")
  const categoryCol = col("category")
  const sizeCol = col("size")
  const quantityCol = col("quantity")
  const long = sizeCol !== undefined && quantityCol !== undefined
  const sizeColumns = columns.filter((c) => c.kind === "sizeColumn")
  if (!long && sizeColumns.length === 0) {
    return { garments: [], ignored, error: "No encontramos columnas de tallas. Agrega una columna por talla (XS, S, M, L, XL…) o las columnas \"Talla\" y \"Cantidad\"." }
  }
  if (long) ignored.push(...sizeColumns.map((c) => c.title))

  const byName = new Map<string, SheetGarment>()
  const garments: SheetGarment[] = []
  for (let r = headerIndex + 1; r < data.length; r++) {
    const row = data[r] ?? []
    if (row.every((cell) => cellText(cell) === "")) continue
    const rowNumber = r + 1
    const name = cellText(row[nameCol]).replace(/\s+/g, " ")
    const issues: string[] = []
    const sizes: SizeQuantity[] = []
    if (long) {
      const size = normalizeSize(cellText(row[sizeCol!]))
      const qty = cellNumber(row[quantityCol!])
      if (!size && qty !== null) issues.push(`Fila ${rowNumber}: falta la talla.`)
      if (qty === "invalid" || (typeof qty === "number" && (!Number.isInteger(qty) || qty < 0))) issues.push(`Fila ${rowNumber}: la cantidad debe ser un número entero.`)
      else if (size && typeof qty === "number" && qty > 0) sizes.push({ size, quantity: qty })
    } else {
      for (const c of sizeColumns) {
        const qty = cellNumber(row[c.index])
        if (qty === null || qty === 0) continue
        if (qty === "invalid" || !Number.isInteger(qty) || qty < 0) issues.push(`Fila ${rowNumber}: la cantidad de la talla ${c.title} debe ser un número entero.`)
        else sizes.push({ size: c.title, quantity: qty })
      }
    }
    const rawPrice = priceCol === undefined ? null : cellNumber(row[priceCol])
    if (rawPrice === "invalid" || (typeof rawPrice === "number" && rawPrice < 0)) issues.push(`Fila ${rowNumber}: el precio no es válido.`)
    const price = typeof rawPrice === "number" && rawPrice >= 0 ? Math.round(rawPrice) : null
    const imageName = imageCol === undefined ? "" : cellText(row[imageCol])
    const categoryName = categoryCol === undefined ? "" : cellText(row[categoryCol])
    const key = nameKey(name)

    const previous = key ? byName.get(key) : undefined
    if (previous && long) {
      // One row per size: merge rows of the same garment.
      previous.rows.push(rowNumber)
      previous.issues.push(...issues)
      for (const s of sizes) {
        const same = previous.sizes.find((x) => x.size === s.size)
        if (same) same.quantity += s.quantity
        else previous.sizes.push(s)
      }
      previous.imageName ||= imageName
      previous.price ??= price
      previous.categoryName ||= categoryName
      continue
    }
    if (previous) issues.push(`"${name}" ya aparece en la fila ${previous.rows[0]}. Deja una sola fila por prenda.`)
    if (!name) issues.push(`Fila ${rowNumber}: falta el nombre de la prenda.`)
    const garment: SheetGarment = { key: `row-${rowNumber}`, rows: [rowNumber], name, imageName, sizes, price, categoryName, issues }
    garments.push(garment)
    if (key && !previous) byName.set(key, garment)
  }
  for (const g of garments) {
    g.sizes = sortSizes(g.sizes)
    if (g.name && g.sizes.length === 0 && g.issues.length === 0) g.issues.push(`Fila ${g.rows[0]}: no tiene cantidades en ninguna talla.`)
  }
  if (garments.length === 0) return { garments, ignored, error: "El archivo no tiene prendas debajo de los títulos." }
  if (garments.length > MAX_BULK_ROWS) return { garments: [], ignored, error: `El archivo tiene ${garments.length} prendas. Divide el cargue en archivos de máximo ${MAX_BULK_ROWS}.` }
  return { garments, ignored }
}

/** Finds the photo for a sheet row: by the "Imagen" cell, or by the garment name when the cell is empty. */
export function findPhoto<T>(garment: Pick<SheetGarment, "imageName" | "name">, photos: Map<string, T>): T | undefined {
  if (garment.imageName) return photos.get(photoKey(garment.imageName))
  return photos.get(photoKey(garment.name))
}

/** Rows of the downloadable template. */
export const TEMPLATE_HEADER = ["Imagen", "Nombre prenda", "XS", "S", "M", "L", "XL", "Precio", "Categoría"]
export const TEMPLATE_EXAMPLES: (string | number | null)[][] = [
  ["camisa-lino-azul.jpg", "Camisa de lino azul", null, 3, 5, 2, null, 129900, "Camisas"],
  ["vestido-floral.jpg", "Vestido floral", 2, 4, 4, 2, 1, 189900, "Vestidos"],
]
