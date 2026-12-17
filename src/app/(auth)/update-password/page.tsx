import type { Metadata } from "next"
import { UpdatePasswordForm } from "@/modules/auth/components/update-password-form"

export const metadata: Metadata = { title: "Nueva contraseña" }

export default function UpdatePasswordPage() {
  return <UpdatePasswordForm />
}
