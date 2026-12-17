"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ClipboardList, Package, Search, User } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useCollection } from "@/stores/demo-store"
import { normalize } from "@/lib/search"

/** Quick search across products, customers and orders (client-side demo). */
export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const products = useCollection("products")
  const customers = useCollection("customers")
  const orders = useCollection("orders")

  const results = useMemo(() => {
    const q = normalize(query)
    if (q.length < 2) return []
    return [
      ...products.filter((p) => normalize(`${p.name} ${p.sku}`).includes(q)).slice(0, 5).map((p) => ({ id: p.id, label: p.name, hint: p.sku, href: `/products/${p.id}`, icon: Package })),
      ...customers.filter((c) => normalize(`${c.name} ${c.email} ${c.phone}`).includes(q)).slice(0, 4).map((c) => ({ id: c.id, label: c.name, hint: c.email, href: `/customers/${c.id}`, icon: User })),
      ...orders.filter((o) => normalize(o.number).includes(q)).slice(0, 4).map((o) => ({ id: o.id, label: `Pedido ${o.number}`, hint: "Pedido en línea", href: `/orders/${o.id}`, icon: ClipboardList })),
    ]
  }, [query, products, customers, orders])

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery("") }}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-full max-w-sm items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:bg-muted/60"
        >
          <Search className="size-4" aria-hidden />
          <span className="truncate">Buscar productos, clientes, pedidos…</span>
        </button>
      </DialogTrigger>
      <DialogContent className="top-[20%] translate-y-0 gap-0 p-0 sm:max-w-lg" showCloseButton={false}>
        <DialogTitle className="sr-only">Búsqueda global</DialogTitle>
        <DialogDescription className="sr-only">Busca productos, clientes o pedidos por nombre, SKU o número.</DialogDescription>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Escribe al menos 2 caracteres" className="h-12 border-0 shadow-none focus-visible:ring-0" aria-label="Buscar" />
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {query.length < 2 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">Busca por nombre, SKU, correo o número de pedido.</p>
          ) : results.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">No hay coincidencias para “{query}”.</p>
          ) : (
            <ul>
              {results.map((r) => (
                <li key={r.id}>
                  <Link href={r.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
                    <r.icon className="size-4 text-muted-foreground" aria-hidden />
                    <span className="flex-1 truncate">{r.label}</span>
                    <span className="truncate text-xs text-muted-foreground">{r.hint}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
