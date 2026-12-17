"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/settings", label: "Negocio" },
  { href: "/settings/users", label: "Usuarios" },
  { href: "/settings/roles", label: "Roles y permisos" },
  { href: "/settings/preferences", label: "Preferencias" },
]

export function SettingsNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Configuración" className="mb-6 flex gap-1 overflow-x-auto border-b">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={pathname === t.href ? "page" : undefined} className={cn("-mb-px border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground", pathname === t.href && "border-primary font-medium text-foreground")}>
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
