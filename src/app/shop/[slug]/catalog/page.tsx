import { Suspense } from "react"
import type { Metadata } from "next"
import { StorefrontCatalog } from "@/modules/storefront/components/storefront-catalog"

export const metadata: Metadata = { title: "Catálogo" }

export default function CatalogPage({ params, searchParams }: PageProps<"/shop/[slug]/catalog">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      {Promise.all([params, searchParams]).then(([{ slug }, query]) => {
        const cat = typeof query.cat === "string" ? query.cat : undefined
        return <StorefrontCatalog key={cat ?? "all"} slug={slug} initialCategory={cat} />
      })}
    </Suspense>
  )
}
