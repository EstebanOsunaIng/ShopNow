import type { Metadata } from "next"
import { OrdersBoard } from "@/modules/orders/components/orders-board"

export const metadata: Metadata = { title: "Seguimiento de pedidos" }

export default function OrdersTrackingPage() {
  return <OrdersBoard />
}
