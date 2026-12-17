import Link from "next/link"
import { ArrowRight, LayoutDashboard, ShieldCheck, ShoppingBag } from "lucide-react"
import { BrandLogo } from "@/components/shared/brand"
import { DemoNotice } from "@/components/shared/demo-notice"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { DEMO_STORE_SLUG } from "@/mocks/ids"

const AREAS = [
  {
    title: "Panel de la tienda",
    description: "Dashboard, productos, inventario por variante, punto de venta, caja, pedidos, clientes y reportes.",
    href: "/login",
    cta: "Entrar como propietaria",
    icon: LayoutDashboard,
  },
  {
    title: "Tienda virtual",
    description: "Catálogo público de Casa Olivo con filtros, ficha de producto, carrito y envío de pedido.",
    href: `/shop/${DEMO_STORE_SLUG}`,
    cta: "Abrir catálogo",
    icon: ShoppingBag,
  },
  {
    title: "Superadministración",
    description: "Tiendas registradas, planes, suscripciones e indicadores globales de la plataforma.",
    href: "/superadmin",
    cta: "Abrir panel de plataforma",
    icon: ShieldCheck,
  },
]

export default function Home() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <BrandLogo />
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">Prototipo v0.1</span>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 pt-10 pb-20">
        <p className="text-sm font-medium text-highlight">Fase 0 · Prototipo navegable</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Gestión comercial y tienda virtual para boutiques y tiendas de ropa.
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Explora las tres áreas del producto con datos ficticios de la boutique Casa Olivo. Todas las operaciones son simuladas.
        </p>
        <DemoNotice className="mt-6 max-w-2xl" />
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {AREAS.map((area) => (
            <Link key={area.href} href={area.href} className="group flex flex-col rounded-lg border bg-card p-5 shadow-xs transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <area.icon className="size-5 text-highlight" aria-hidden />
              <h2 className="mt-4 font-medium">{area.title}</h2>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{area.description}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-highlight">
                {area.cta}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}
