import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { CustomerHistory } from "@/modules/customers/components/customer-history"
import { customers } from "@/mocks/people"

export const metadata: Metadata = { title: "Historial del cliente" }

export function generateStaticParams() {
  return customers.map((c) => ({ id: c.id }))
}

export default function CustomerHistoryPage({ params }: PageProps<"/customers/[id]/history">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <CustomerHistory id={id} />)}</Suspense>
}
