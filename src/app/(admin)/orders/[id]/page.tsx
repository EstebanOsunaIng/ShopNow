import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { OrderDetail } from "@/modules/orders/components/order-detail"
import { orders } from "@/mocks/transactions"

export const metadata: Metadata = { title: "Pedido" }

export function generateStaticParams() {
  return orders.map((o) => ({ id: o.id }))
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <OrderDetail id={id} />)}</Suspense>
}
