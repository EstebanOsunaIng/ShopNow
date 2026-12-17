import { BrandLogo } from "@/components/shared/brand"

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[1fr_minmax(0,560px)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <BrandLogo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-xs text-muted-foreground">Prototipo · autenticación solo visual, sin cuentas reales.</p>
      </div>
      <aside className="relative hidden overflow-hidden border-l bg-muted/50 lg:flex lg:flex-col lg:justify-center lg:px-12">
        <div className="max-w-md">
          <p className="text-sm font-medium text-primary">Para boutiques y tiendas de ropa</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-balance">Inventario por talla y color, ventas en caja y pedidos en línea en un solo lugar.</h2>
          <dl className="mt-8 grid grid-cols-2 gap-3">
            {[
              ["Ventas de hoy", "$ 1.249.300"],
              ["Pedidos por confirmar", "2"],
              ["Variantes con stock bajo", "17"],
              ["Ticket promedio", "$ 178.400"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-card p-4 shadow-xs">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="tabular mt-1 text-lg font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-muted-foreground">Cifras de ejemplo de la tienda ficticia Casa Olivo.</p>
        </div>
      </aside>
    </div>
  )
}
