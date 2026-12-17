"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { Check, Copy, Download, ExternalLink, MessageCircle, QrCode, Share2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

const noopSubscribe = () => () => {}

/** Full public URL of a store's catalog, built from the current origin (works in prod, previews and local). */
export function useStorePublicUrl(slug: string) {
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "")
  return `${origin}/shop/${slug}`
}

function useCanNativeShare() {
  return useSyncExternalStore(noopSubscribe, () => typeof navigator.share === "function", () => false)
}

/** QR as a PNG data URL. The library is loaded on demand to keep it out of the main bundle. */
function useQrDataUrl(text: string) {
  const [result, setResult] = useState<{ text: string; url: string } | null>(null)
  useEffect(() => {
    if (!text.startsWith("http")) return
    let cancelled = false
    import("qrcode")
      .then((QR) => QR.toDataURL(text, { width: 640, margin: 2, errorCorrectionLevel: "M", color: { dark: "#1c1c1c", light: "#ffffff" } }))
      .then((url) => { if (!cancelled) setResult({ text, url }) })
      .catch(() => { if (!cancelled) setResult(null) })
    return () => { cancelled = true }
  }, [text])
  return result?.text === text ? result.url : null
}

interface ShareStoreLinkProps {
  slug: string
  storeName: string
  className?: string
}

/** Public catalog link with copy, WhatsApp, native share and a downloadable QR. */
export function ShareStoreLink({ slug, storeName, className }: ShareStoreLinkProps) {
  const url = useStorePublicUrl(slug)
  const ready = url.startsWith("http")
  const canShare = useCanNativeShare()
  const qr = useQrDataUrl(ready ? url : "")
  const [copied, setCopied] = useState(false)
  const message = `Hola, te comparto el catálogo de ${storeName}. Puedes ver los productos y hacer tu pedido aquí: ${url}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success("Enlace copiado")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("No se pudo copiar", { description: "Selecciona el enlace y cópialo manualmente." })
    }
  }

  async function share() {
    try {
      await navigator.share({ title: storeName, text: `Catálogo de ${storeName}`, url })
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <label htmlFor={`store-url-${slug}`} className="text-xs text-muted-foreground">Enlace del catálogo</label>
        <div className="mt-1 flex gap-2">
          <Input id={`store-url-${slug}`} readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
          <Button type="button" variant="outline" size="icon" onClick={copy} disabled={!ready} aria-label="Copiar enlace" title="Copiar enlace">
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Tus clientes no necesitan cuenta para ver el catálogo y hacer pedidos.</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" asChild>
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
        </Button>
        <Button type="button" variant="outline" size="sm" asChild>
          <a href={`/shop/${slug}`} target="_blank" rel="noreferrer"><ExternalLink /> Ver tienda</a>
        </Button>
        {canShare ? (
          <Button type="button" variant="outline" size="sm" className="col-span-2" onClick={share}><Share2 /> Compartir…</Button>
        ) : null}
      </div>

      <div className="flex items-center gap-3 rounded-md border bg-muted/30 p-3">
        <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing to optimize
            <img src={qr} alt={`Código QR del catálogo de ${storeName}`} className="size-full" />
          ) : (
            <QrCode className="size-8 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-medium">Código QR</p>
          <p className="text-xs text-muted-foreground">Imprímelo para el mostrador, bolsas o etiquetas.</p>
          <Button type="button" variant="outline" size="sm" disabled={!qr} asChild={Boolean(qr)}>
            {qr ? <a href={qr} download={`qr-catalogo-${slug}.png`}><Download /> Descargar PNG</a> : <span><Download /> Descargar PNG</span>}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Button that opens the share panel in a dialog (for the dashboard and other pages). */
export function ShareStoreButton({ slug, storeName }: { slug: string; storeName: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline"><Share2 /> Compartir tienda</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Comparte tu tienda virtual</DialogTitle>
          <DialogDescription>Envía este enlace a tus clientes para que vean el catálogo de {storeName}.</DialogDescription>
        </DialogHeader>
        <ShareStoreLink slug={slug} storeName={storeName} />
      </DialogContent>
    </Dialog>
  )
}
