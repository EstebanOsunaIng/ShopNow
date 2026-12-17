"use client"

import { useRef, useState } from "react"
import Image from "next/image"
import { ImagePlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PHOTO_ACCEPT, previewUrl, releasePreviews } from "@/lib/images"
import { cn } from "@/lib/utils"

interface Props {
  id: string
  value: File | null
  onChange: (file: File | null) => void
  invalid?: boolean
  className?: string
}

/** One product photo: tap to take/choose a picture (camera on phones) or drag it in. */
export function PhotoDrop({ id, value, onChange, invalid, className }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const preview = value ? previewUrl(value) : undefined

  function change(file: File | null) {
    if (value) releasePreviews([value])
    onChange(file)
  }

  function pick(files: FileList | null) {
    const file = files?.[0]
    if (file && file.type.startsWith("image/")) change(file)
  }

  return (
    <div className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          pick(e.dataTransfer.files)
        }}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className={cn(
          "relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border-2 border-dashed bg-muted/40 text-sm text-muted-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          dragging && "border-primary bg-accent",
          invalid && "border-danger/50 text-danger",
          preview && "border-solid",
        )}
      >
        {preview ? (
          <Image src={preview} alt="Foto de la prenda" fill unoptimized className="object-cover" />
        ) : (
          <>
            <ImagePlus className="size-8" aria-hidden />
            <span className="font-medium text-foreground">Sube la foto de la prenda</span>
            <span className="px-6 text-center text-xs">Toca para tomarla o elegirla, o arrástrala aquí. JPG, PNG o WebP.</span>
          </>
        )}
      </button>
      {value ? (
        <div className="absolute inset-x-2 bottom-2 flex justify-between gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()}>Cambiar foto</Button>
          <Button type="button" size="icon-sm" variant="secondary" onClick={() => change(null)} aria-label="Quitar foto"><X /></Button>
        </div>
      ) : null}
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ""
        }}
      />
    </div>
  )
}
