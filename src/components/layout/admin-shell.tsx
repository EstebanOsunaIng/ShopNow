"use client"

import { useState } from "react"
import Link from "next/link"
import { Menu, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { DemoBadge } from "@/components/shared/demo-notice"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { AdminNav, AdminSidebar } from "./admin-sidebar"
import { GlobalSearch } from "./global-search"
import { Notifications } from "./notifications"
import { UserMenu } from "./user-menu"

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-dvh bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow">
        Saltar al contenido
      </a>
      <AdminSidebar />
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 bg-sidebar p-0">
          <SheetTitle className="sr-only">Menú</SheetTitle>
          <SheetDescription className="sr-only">Navegación del panel de la tienda</SheetDescription>
          <AdminNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menú">
            <Menu />
          </Button>
          <div className="min-w-0 flex-1">
            <GlobalSearch />
          </div>
          <DemoBadge className="hidden sm:inline-flex" />
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/sales/pos">
              <Plus /> Nueva venta
            </Link>
          </Button>
          <ThemeToggle />
          <Notifications />
          <UserMenu />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
