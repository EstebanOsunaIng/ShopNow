import type { Metadata } from "next"
import { PreferencesSettings } from "@/modules/settings/components/preferences-settings"

export const metadata: Metadata = { title: "Preferencias" }

export default function Page() {
  return <PreferencesSettings />
}
