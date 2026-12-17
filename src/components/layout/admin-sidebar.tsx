"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronsUpDown, ExternalLink } from "lucide-react"
import { ADMIN_NAV, isActive } from "@/config/admin-nav"
import { BrandLogo, StoreMonogram } from "@/components/shared/brand"
import { useCollection } from "@/stores/demo-store"
import { cn } from "@/lib/utils"

const TOP_LEVEL = ADMIN_NAV.flatMap((g) => g.items.map((i) => i.href))

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const stores = useCollection("stores")
  const plans = useCollection("plans")
  const products = useCollection("products")
  const store = stores[0]
  const plan = plans.find((p) => p.id === store.planId)
  const usage = plan ? products.length / plan.limits.products : 0

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-sidebar-border px-4">
        <BrandLogo href="/dashboard" />
      </div>
      <div className="px-3 pt-3">
        <Link
          href="/select-store"
          onClick={onNavigate}
          className="flex w-full items-center gap-2.5 rounded-md border border-sidebar-border bg-background px-2.5 py-2 text-left shadow-xs transition-colors hover:bg-sidebar-accent"
        >
          <StoreMonogram name={store.name} color={store.brandColor} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{store.name}</span>
            <span className="block truncate text-xs text-muted-foreground">Plan {plan?.name}</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      </div>
      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 py-3">
        {ADMIN_NAV.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="mb-1 px-2 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href, TOP_LEVEL) || (item.match ?? []).some((m) => pathname.startsWith(m))
                const childHrefs = item.children?.map((c) => c.href) ?? []
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                      )}
                    >
                      <item.icon className={cn("size-4 shrink-0", active ? "text-highlight" : "text-muted-foreground")} aria-hidden />
                      {item.label}
                    </Link>
                    {active && item.children ? (
                      <ul className="mt-0.5 mb-1 ml-[1.1rem] space-y-0.5 border-l border-sidebar-border pl-3">
                        {item.children.map((child) => {
                          const childActive = isActive(pathname, child.href, childHrefs)
                          return (
                            <li key={child.href}>
                              <Link
                                href={child.href}
                                onClick={onNavigate}
                                aria-current={childActive ? "page" : undefined}
                                className={cn("block rounded px-2 py-1 text-[13px] text-muted-foreground hover:text-foreground", childActive && "font-medium text-foreground")}
                              >
                                {child.label}
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="space-y-3 border-t border-sidebar-border p-3">
        <div className="px-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Productos del plan</span>
            <span className="tabular">
              {products.length} / {plan?.limits.products.toLocaleString("es-CO")}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(usage * 100, 2)}%` }} />
          </div>
        </div>
        <Link
          href={`/shop/${store.slug}`}
          target="_blank"
          className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          Ver tienda virtual
          <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  )
}

export function AdminSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar lg:block">
      <AdminNav />
    </aside>
  )
}
