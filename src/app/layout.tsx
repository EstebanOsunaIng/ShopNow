import type { Metadata, Viewport } from "next"
import { Fraunces, Geist, Geist_Mono } from "next/font/google"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { THEME_INIT_SCRIPT } from "@/lib/theme"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })
/** Display serif used only by public storefronts */
const fraunces = Fraunces({ variable: "--font-display", subsets: ["latin"] })

/** Absolute base for social preview URLs (og:image). On Vercel, the production domain. */
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "ShopNow · Gestión comercial para tiendas de ropa", template: "%s · ShopNow" },
  description: "Prototipo navegable: inventario, punto de venta, pedidos y tienda virtual para boutiques.",
  robots: { index: false, follow: false },
  // Favicon, app icons and the social preview image live as files in src/app (favicon.ico, icon.png, apple-icon.png, opengraph-image.jpg, twitter-image.jpg).
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "ShopNow",
    title: "ShopNow · Gestión comercial para tiendas de ropa",
    description: "Inventario por talla y color, punto de venta, pedidos y tu tienda virtual en un solo lugar.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ShopNow · Gestión comercial para tiendas de ropa",
    description: "Inventario por talla y color, punto de venta, pedidos y tu tienda virtual en un solo lugar.",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6e9e0" },
    { media: "(prefers-color-scheme: dark)", color: "#151412" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Static, trusted script: sets the theme class before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  )
}
