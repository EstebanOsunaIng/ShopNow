import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { ProductDetail } from "@/modules/products/components/product-detail"
import { products } from "@/mocks/catalog"

export const metadata: Metadata = { title: "Producto" }

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }))
}

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <ProductDetail id={id} />)}</Suspense>
}
