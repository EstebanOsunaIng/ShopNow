import { BrandLogo } from "@/components/shared/brand"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { isBackendEnabled } from "@/lib/supabase/config"

const HIGHLIGHTS = ["Inventario por talla y color", "Punto de venta y caja", "Pedidos en línea"]

/**
 * Auth layout inspired by the "Vesper Glass Auth" on 21st.dev: a translucent
 * card over a soft, slowly moving gradient. Shared by login, register,
 * password recovery and store selection.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-32 size-[34rem] rounded-full bg-[oklch(0.7_0.07_150)] dark:bg-[oklch(0.72_0.11_45)] opacity-40 dark:opacity-25 blur-3xl motion-safe:animate-[auth-float_18s_ease-in-out_infinite]" />
        <div className="absolute top-1/3 -right-40 size-[30rem] rounded-full bg-[oklch(0.86_0.05_80)] opacity-60 dark:bg-[oklch(0.5_0.06_80)] dark:opacity-25 blur-3xl motion-safe:animate-[auth-float_22s_ease-in-out_infinite_reverse]" />
        <div className="absolute -bottom-48 left-1/4 size-[28rem] rounded-full bg-[oklch(0.78_0.06_130)] opacity-40 dark:opacity-15 blur-3xl motion-safe:animate-[auth-float_26s_ease-in-out_infinite]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(60,45,30,0.09)_1px,transparent_0)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      </div>

      <header className="flex items-center justify-between px-5 py-5 sm:px-10">
        <BrandLogo />
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl bg-card/60 p-6 shadow-[0_30px_80px_-30px_rgba(60,40,20,0.45)] ring-1 ring-white/70 dark:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] dark:ring-white/10 backdrop-blur-xl sm:p-9">{children}</div>
          <ul className="mt-6 flex flex-wrap justify-center gap-2">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="rounded-full bg-card/50 px-3 py-1 text-xs text-muted-foreground ring-1 ring-white/70 dark:ring-white/10 backdrop-blur">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </main>

      <footer className="px-5 pb-5 text-center text-xs text-muted-foreground sm:px-10 sm:text-left">{isBackendEnabled ? "Tus datos se guardan de forma segura en la nube." : "Prototipo · autenticación solo visual, sin cuentas reales."}</footer>
    </div>
  )
}
