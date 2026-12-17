import { Suspense } from "react"
import type { Metadata } from "next"
import { StorefrontProduct } from "@/modules/storefront/components/storefront-product"
import { products } from "@/mocks/catalog"
import { DEMO_STORE_SLUG } from "@/mocks/ids"

export const metadata: Metadata = { title: "Producto" }

export function generateStaticParams() {
  return products.map((p) => ({ slug: DEMO_STORE_SLUG, id: p.id }))
}

export default function ShopProductPage({ params }: PageProps<"/shop/[slug]/product/[id]">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}>{params.then(({ slug, id }) => <StorefrontProduct key={id} slug={slug} id={id} />)}</Suspense>
}
