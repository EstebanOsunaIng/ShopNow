import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { SaleDetail } from "@/modules/sales/components/sale-detail"
import { sales } from "@/mocks/transactions"

export const metadata: Metadata = { title: "Detalle de venta" }

export function generateStaticParams() {
  // Prerender the most recent sales; older ones render on demand.
  return sales.slice(-30).map((s) => ({ id: s.id }))
}

export default function SalePage({ params }: PageProps<"/sales/[id]">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <SaleDetail id={id} />)}</Suspense>
}
