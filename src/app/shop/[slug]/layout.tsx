import { Suspense } from "react"
import { StorefrontShell } from "@/modules/storefront/components/storefront-shell"
import { platformStores } from "@/mocks/platform"

export function generateStaticParams() {
  return platformStores.map((s) => ({ slug: s.slug }))
}

export default function StorefrontLayout({ children, params }: LayoutProps<"/shop/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      {params.then(({ slug }) => <StorefrontShell slug={slug}>{children}</StorefrontShell>)}
    </Suspense>
  )
}
