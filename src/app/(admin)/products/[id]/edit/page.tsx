import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { ProductEdit } from "@/modules/products/components/product-edit"
import { products } from "@/mocks/catalog"

export const metadata: Metadata = { title: "Editar producto" }

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }))
}

export default function EditProductPage({ params }: PageProps<"/products/[id]/edit">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <ProductEdit id={id} />)}</Suspense>
}
