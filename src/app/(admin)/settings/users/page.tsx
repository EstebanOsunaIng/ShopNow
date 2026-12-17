import type { Metadata } from "next"
import { UsersSettings } from "@/modules/settings/components/users-settings"

export const metadata: Metadata = { title: "Usuarios" }

export default function Page() {
  return <UsersSettings />
}
