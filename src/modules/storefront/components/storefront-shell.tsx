"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AtSign, Menu, MessageCircle, ShoppingBag, Store, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { BrandMark } from "@/components/shared/brand"
import { EmptyState } from "@/components/shared/empty-state"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { useCart } from "@/stores/cart-store"
import { useStorefront } from "./use-storefront"
import { cn } from "@/lib/utils"
import { isBackendEnabled } from "@/lib/supabase/config"

export function StorefrontShell({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { store, categories } = useStorefront(slug)
  const cart = useCart(slug)
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const count = cart.reduce((a, l) => a + l.quantity, 0)
  const base = `/shop/${slug}`

  if (!store) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <EmptyState icon={Store} title="Tienda no encontrada" description="Revisa la dirección. Esta tienda no existe en la plataforma." action={<Button asChild variant="outline"><Link href="/">Ir al inicio</Link></Button>} />
      </div>
    )
  }
  if (store.status === "suspended") {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <EmptyState icon={Store} title={`${store.name} no está disponible`} description="La tienda virtual se encuentra temporalmente inactiva." />
      </div>
    )
  }

  const nav = [
    { href: base, label: "Inicio" },
    { href: `${base}/catalog`, label: "Catálogo" },
    ...categories.slice(0, 3).map((c) => ({ href: `${base}/catalog?cat=${c.slug}`, label: c.name })),
  ]
  const whatsapp = `https://wa.me/57${store.whatsapp.replace(/\D/g, "")}`

  return (
    <div className="storefront flex min-h-dvh flex-col bg-background text-foreground" style={{ "--brand": store.brandColor } as React.CSSProperties}>
      <div className="bg-[var(--brand)] px-4 py-1.5 text-center text-xs text-white">
        {store.city ? `Envíos en ${store.city} y área metropolitana · ` : ""}Coordina tu pago por WhatsApp
      </div>
      <header className="sticky top-0 z-30 border-b border-foreground/5 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMenuOpen(true)} aria-label="Abrir menú"><Menu /></Button>
          <Link href={base} className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{store.name}</Link>
          <nav aria-label="Tienda" className="ml-8 hidden items-center gap-6 md:flex">
            {nav.slice(0, 2).map((item) => (
              <Link key={item.href} href={item.href} className={cn("text-sm text-foreground/75 hover:text-foreground", pathname === item.href && "font-medium text-foreground")}>{item.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <Button variant="ghost" size="icon" asChild><Link href={`${base}/account`} aria-label="Mi cuenta"><User /></Link></Button>
            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link href={`${base}/cart`} aria-label={`Carrito (${count} artículos)`}>
                <ShoppingBag />
                {count > 0 ? <span className="absolute -top-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full bg-[var(--brand)] text-[10px] font-semibold text-white">{count}</span> : null}
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 bg-background">
          <SheetTitle className="px-4 pt-4 font-display text-xl">{store.name}</SheetTitle>
          <SheetDescription className="sr-only">Menú de la tienda</SheetDescription>
          <nav className="flex flex-col px-2">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="rounded-md px-2 py-2.5 text-base hover:bg-foreground/5">{item.label}</Link>
            ))}
            <Link href={`${base}/account`} onClick={() => setMenuOpen(false)} className="rounded-md px-2 py-2.5 text-base hover:bg-foreground/5">Mi cuenta</Link>
          </nav>
        </SheetContent>
      </Sheet>
      <main className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-foreground/5 bg-card">
        <div className="mx-auto grid grid-cols-1 max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
          <div>
            <p className="font-display text-lg font-semibold">{store.name}</p>
            <p className="mt-2 text-sm text-foreground/75">{store.tagline}</p>
          </div>
          <div className="text-sm text-foreground/75">
            <p className="font-medium text-foreground">Visítanos</p>
            <p className="mt-2">{store.address}</p>
            <p>{[store.city, store.phone].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-sm">
            <p className="font-medium">Contacto</p>
            <div className="mt-2 flex gap-2">
              <Button variant="outline" size="sm" asChild><a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button>
              <Button variant="outline" size="icon-sm" aria-label="Instagram (demo)" asChild><a href="https://www.instagram.com" target="_blank" rel="noreferrer"><AtSign /></a></Button>
            </div>
          </div>
        </div>
        <div className="border-t border-foreground/5 py-4 text-center text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><BrandMark className="size-4 rounded" /> Tienda creada con ShopNow{isBackendEnabled ? "" : " · Prototipo, sin pagos reales"}</span>
        </div>
      </footer>
    </div>
  )
}
