import { Suspense } from "react"
import type { Metadata } from "next"
import { RouteSkeleton } from "@/components/shared/route-skeleton"
import { PlatformStoreDetail } from "@/modules/superadmin/components/platform-store-detail"
import { platformStores } from "@/mocks/platform"

export const metadata: Metadata = { title: "Tienda" }

export function generateStaticParams() {
  return platformStores.map((s) => ({ id: s.id }))
}

export default function SuperadminStorePage({ params }: PageProps<"/superadmin/stores/[id]">) {
  return <Suspense fallback={<RouteSkeleton />}>{params.then(({ id }) => <PlatformStoreDetail id={id} />)}</Suspense>
}
