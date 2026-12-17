"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/reports", label: "Resumen" },
  { href: "/reports/sales", label: "Ventas" },
  { href: "/reports/products", label: "Productos y categorías" },
  { href: "/reports/inventory", label: "Inventario" },
]

export function ReportsNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Reportes" className="mb-5 flex gap-1 overflow-x-auto border-b">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={pathname === t.href ? "page" : undefined} className={cn("-mb-px border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground", pathname === t.href && "border-primary font-medium text-foreground")}>
          {t.label}
        </Link>
      ))}
    </nav>
  )
}

/** Simulated export: no file is generated during the mockup phase. */
export function ExportButton({ label = "Exportar", rows }: { label?: string; rows: number }) {
  return (
    <Button variant="outline" onClick={() => toast.info("Exportación simulada", { description: `Se exportarían ${rows} filas a CSV/Excel. En esta fase no se generan archivos.` })}>
      <Download /> {label}
    </Button>
  )
}
