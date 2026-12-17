import { AdminShell } from "@/components/layout/admin-shell"
import { AdminGate } from "@/modules/auth/components/data-gate"

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGate>
      <AdminShell>{children}</AdminShell>
    </AdminGate>
  )
}
