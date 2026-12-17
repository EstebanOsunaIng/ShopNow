"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeftRight, CreditCard, LayoutDashboard, Menu, ShieldCheck, Store } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { BrandMark } from "@/components/shared/brand"
import { DemoBadge } from "@/components/shared/demo-notice"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/superadmin", label: "Resumen", icon: LayoutDashboard, exact: true },
  { href: "/superadmin/stores", label: "Tiendas", icon: Store },
  { href: "/superadmin/subscriptions", label: "Suscripciones", icon: CreditCard },
]

function PlatformNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <div className="flex h-full flex-col bg-platform text-platform-foreground">
      <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4">
        <Link href="/superadmin" onClick={onNavigate} className="inline-flex items-center gap-2 font-semibold tracking-tight text-white">
          <BrandMark />
          ShopNow
        </Link>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-platform-muted uppercase">Plataforma</span>
      </div>
      <nav aria-label="Plataforma" className="flex-1 space-y-0.5 p-3">
        {NAV.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                active ? "bg-platform-accent font-medium text-white" : "text-platform-muted hover:bg-white/5 hover:text-white",
              )}
            >
              <item.icon className="size-4" aria-hidden />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="space-y-3 border-t border-white/10 p-3">
        <div className="flex gap-2 rounded-md bg-white/5 p-2.5 text-xs leading-relaxed text-platform-muted">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <p>Acceso mínimo: solo métricas agregadas. Ventas, clientes y costos de cada tienda no son visibles aquí.</p>
        </div>
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-platform-muted hover:bg-white/5 hover:text-white">
          <ArrowLeftRight className="size-4" aria-hidden /> Ir al panel de tienda
        </Link>
      </div>
    </div>
  )
}

export function PlatformShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-dvh bg-muted/40">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow">
        Saltar al contenido
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        <PlatformNav />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-none p-0">
          <SheetTitle className="sr-only">Menú de plataforma</SheetTitle>
          <SheetDescription className="sr-only">Navegación del panel superadmin</SheetDescription>
          <PlatformNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menú">
            <Menu />
          </Button>
          <p className="flex-1 truncate text-sm text-muted-foreground">Administración de la plataforma</p>
          <DemoBadge className="hidden sm:inline-flex" />
          <ThemeToggle />
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-platform text-xs ring-1 ring-white/10 font-semibold text-white" aria-hidden>SP</span>
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-medium">Soporte ShopNow</p>
              <p className="text-xs text-muted-foreground">Superadmin</p>
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
