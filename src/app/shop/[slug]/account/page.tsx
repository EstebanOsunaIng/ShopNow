import { Suspense } from "react"
import type { Metadata } from "next"
import { StorefrontAccount } from "@/modules/storefront/components/storefront-account"

export const metadata: Metadata = { title: "Mi cuenta" }

export default function AccountPage({ params }: PageProps<"/shop/[slug]/account">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}>{params.then(({ slug }) => <StorefrontAccount slug={slug} />)}</Suspense>
}
