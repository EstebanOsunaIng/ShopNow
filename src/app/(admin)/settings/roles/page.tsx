import type { Metadata } from "next"
import { RolesSettings } from "@/modules/settings/components/roles-settings"

export const metadata: Metadata = { title: "Roles y permisos" }

export default function Page() {
  return <RolesSettings />
}
