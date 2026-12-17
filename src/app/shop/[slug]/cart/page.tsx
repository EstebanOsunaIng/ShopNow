import { Suspense } from "react"
import type { Metadata } from "next"
import { StorefrontCart } from "@/modules/storefront/components/storefront-cart"

export const metadata: Metadata = { title: "Carrito" }

export default function CartPage({ params }: PageProps<"/shop/[slug]/cart">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}>{params.then(({ slug }) => <StorefrontCart slug={slug} />)}</Suspense>
}
