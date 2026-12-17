import type { Metadata } from "next"
import { PlatformShell } from "@/modules/superadmin/components/platform-shell"

export const metadata: Metadata = { title: { default: "Plataforma", template: "%s · Plataforma ShopNow" } }

export default function SuperadminLayout({ children }: LayoutProps<"/superadmin">) {
  return <PlatformShell>{children}</PlatformShell>
}
