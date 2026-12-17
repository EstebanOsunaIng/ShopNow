/** Variables públicas de Supabase. Sin ellas la app corre en modo demostración. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""

/** true cuando la app usa la base de datos real (Supabase) en vez de datos simulados. */
export const isBackendEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

/** Bucket público de fotos de productos (ruta: <store_id>/<product_id>/<archivo>). */
export const PRODUCT_IMAGES_BUCKET = "product-images"

/** URL pública de una foto guardada en Storage. */
export function productImageUrl(storagePath: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${storagePath.split("/").map(encodeURIComponent).join("/")}`
}
