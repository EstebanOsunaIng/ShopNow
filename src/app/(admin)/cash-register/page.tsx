import type { Metadata } from "next"
import { CashRegisterView } from "@/modules/cash-register/components/cash-register-view"

export const metadata: Metadata = { title: "Caja" }

export default function CashRegisterPage() {
  return <CashRegisterView />
}
