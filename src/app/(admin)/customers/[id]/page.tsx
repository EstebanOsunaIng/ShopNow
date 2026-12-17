import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { CustomerDetail } from "@/modules/customers/components/customer-detail"
import { customers } from "@/mocks/people"

export const metadata: Metadata = { title: "Cliente" }

export function generateStaticParams() {
  return customers.map((c) => ({ id: c.id }))
}

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <CustomerDetail id={id} />)}</Suspense>
}
