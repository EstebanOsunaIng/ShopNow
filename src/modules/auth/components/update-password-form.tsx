"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, describedBy } from "@/components/shared/field"
import { isBackendEnabled, supabase } from "@/lib/supabase/client"
import { authErrorMessage } from "./auth-errors"

const schema = z
  .object({ password: z.string().min(8, "Mínimo 8 caracteres."), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Las contraseñas no coinciden.", path: ["confirm"] })
type Values = z.infer<typeof schema>

/** Destination of the password-recovery email: the link opens a temporary session. */
export function UpdatePasswordForm() {
  const router = useRouter()
  const [hasSession, setHasSession] = useState<boolean | null>(isBackendEnabled ? null : true)
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } })

  useEffect(() => {
    if (!isBackendEnabled) return
    const client = supabase()
    void client.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)))
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setHasSession(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function onSubmit(values: Values) {
    setFormError(null)
    if (!isBackendEnabled) {
      router.push("/login")
      return
    }
    const { error } = await supabase().auth.updateUser({ password: values.password })
    if (error) {
      setFormError(authErrorMessage(error))
      return
    }
    toast.success("Contraseña actualizada.")
    router.push("/select-store")
  }

  if (hasSession === null) return <p className="text-center text-sm text-muted-foreground">Verificando el enlace…</p>
  if (!hasSession) {
    return (
      <div className="text-center">
        <h1 className="font-display text-2xl font-medium tracking-tight">El enlace no es válido</h1>
        <p className="mt-2 text-sm text-muted-foreground">Puede que haya vencido o ya se haya usado. Solicita uno nuevo.</p>
        <Button asChild variant="outline" className="mt-6 w-full"><Link href="/forgot-password">Solicitar otro enlace</Link></Button>
      </div>
    )
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-medium tracking-tight">Crea una nueva contraseña</h1>
      <p className="mt-1 text-sm text-muted-foreground">Úsala la próxima vez que ingreses.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Field label="Nueva contraseña" htmlFor="password" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" {...describedBy("password", errors.password?.message)} {...register("password")} />
        </Field>
        <Field label="Confirmar contraseña" htmlFor="confirm" error={errors.confirm?.message}>
          <Input type="password" autoComplete="new-password" {...describedBy("confirm", errors.confirm?.message)} {...register("confirm")} />
        </Field>
        {formError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formError}</p> : null}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : null}
          Guardar contraseña
        </Button>
      </form>
    </div>
  )
}
