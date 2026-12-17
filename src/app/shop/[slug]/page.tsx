import { Suspense } from "react"
import type { Metadata } from "next"
import { StorefrontHome } from "@/modules/storefront/components/storefront-home"
import { platformStores } from "@/mocks/platform"

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const store = platformStores.find((s) => s.slug === slug)
  return { title: store ? `${store.name} · Tienda en línea` : "Tienda" }
}

export default function ShopHomePage({ params }: PageProps<"/shop/[slug]">) {
  return <Suspense>{params.then(({ slug }) => <StorefrontHome slug={slug} />)}</Suspense>
}
