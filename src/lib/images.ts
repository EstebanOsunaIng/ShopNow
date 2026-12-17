import { DomainError } from "@/lib/errors"

/** Longest side of a stored product photo, in pixels. Enough for zoom on retina screens. */
const MAX_SIDE = 1600
const QUALITY = 0.85

/** Extensions accepted when choosing photos (matches the Storage bucket rules). */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"

/**
 * Prepares a product photo in the browser before uploading it: scales it down
 * to MAX_SIDE and re-encodes it as WebP. Phone photos (4–10 MB) end up around
 * 200–400 KB, well under the bucket's 5 MB limit, and EXIF data (GPS) is dropped.
 */
export async function preparePhoto(file: Blob): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new DomainError("El archivo no es una imagen.")
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    throw new DomainError("No se pudo leer la imagen. Usa una foto JPG, PNG o WebP.")
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) throw new DomainError("Tu navegador no permite procesar imágenes.")
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY))
  // Safari < 17 cannot encode WebP and silently returns PNG; JPEG keeps the size small.
  if (blob && blob.type === "image/webp") return blob
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY))
  if (!jpeg) throw new DomainError("No se pudo procesar la imagen.")
  return jpeg
}

/** File extension for a prepared photo. */
export function photoExtension(blob: Blob): string {
  return blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg"
}

const previews = new WeakMap<Blob, string>()

/** Local preview URL for a chosen file (created once per file). */
export function previewUrl(file: Blob): string {
  let url = previews.get(file)
  if (!url) {
    url = URL.createObjectURL(file)
    previews.set(file, url)
  }
  return url
}

/** Frees the preview of files that are no longer shown. */
export function releasePreviews(files: Iterable<Blob>): void {
  for (const file of files) {
    const url = previews.get(file)
    if (url) URL.revokeObjectURL(url)
    previews.delete(file)
  }
}
