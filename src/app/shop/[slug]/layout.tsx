import { Suspense } from "react"
import { StorefrontShell } from "@/modules/storefront/components/storefront-shell"
import { platformStores } from "@/mocks/platform"
import { StorefrontGate } from "@/modules/auth/components/data-gate"

export function generateStaticParams() {
  return platformStores.map((s) => ({ slug: s.slug }))
}

export default function StorefrontLayout({ children, params }: LayoutProps<"/shop/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      {params.then(({ slug }) => (
        <StorefrontGate slug={slug}>
          <StorefrontShell slug={slug}>{children}</StorefrontShell>
        </StorefrontGate>
      ))}
    </Suspense>
  )
}
