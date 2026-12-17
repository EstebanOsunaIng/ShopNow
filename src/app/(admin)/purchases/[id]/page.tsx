import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { PurchaseDetail } from "@/modules/purchases/components/purchase-detail"
import { purchases } from "@/mocks/transactions"

export const metadata: Metadata = { title: "Orden de compra" }

export function generateStaticParams() {
  return purchases.map((p) => ({ id: p.id }))
}

export default function PurchasePage({ params }: PageProps<"/purchases/[id]">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <PurchaseDetail id={id} />)}</Suspense>
}
