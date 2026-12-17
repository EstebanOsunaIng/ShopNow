import type { Metadata } from "next"
import { SubscriptionsView } from "@/modules/superadmin/components/subscriptions-view"

export const metadata: Metadata = { title: "Suscripciones" }

export default function SuperadminSubscriptionsPage() {
  return <SubscriptionsView />
}
