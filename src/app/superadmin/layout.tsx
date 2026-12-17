import type { Metadata } from "next"
import { PlatformShell } from "@/modules/superadmin/components/platform-shell"
import { PlatformGate } from "@/modules/auth/components/data-gate"

export const metadata: Metadata = { title: { default: "Plataforma", template: "%s · Plataforma ShopNow" } }

export default function SuperadminLayout({ children }: LayoutProps<"/superadmin">) {
  return (
    <PlatformGate>
      <PlatformShell>{children}</PlatformShell>
    </PlatformGate>
  )
}
