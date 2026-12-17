"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Loader2, MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, describedBy } from "@/components/shared/field"
import { isBackendEnabled, supabase } from "@/lib/supabase/client"
import { authErrorMessage } from "./auth-errors"

const schema = z.object({ email: z.email("Ingresa un correo válido.") })
type Values = z.infer<typeof schema>

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } })

  async function onSubmit(values: Values) {
    setFormError(null)
    if (!isBackendEnabled) {
      await new Promise((r) => setTimeout(r, 700))
      setSentTo(values.email)
      return
    }
    const { error } = await supabase().auth.resetPasswordForEmail(values.email, { redirectTo: `${window.location.origin}/update-password` })
    if (error) {
      setFormError(authErrorMessage(error))
      return
    }
    setSentTo(values.email)
  }

  if (sentTo) {
    return (
      <div className="text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-success-soft">
          <MailCheck className="size-5 text-success" aria-hidden />
        </div>
        <h1 className="mt-4 font-display text-2xl font-medium tracking-tight">Revisa tu correo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Si <span className="font-medium text-foreground">{sentTo}</span> está registrado, recibirás un enlace para restablecer tu contraseña.
        </p>
        {isBackendEnabled ? null : <p className="mt-2 text-xs text-muted-foreground">Simulado: no se envió ningún correo.</p>}
        <Button asChild variant="outline" className="mt-6 w-full">
          <Link href="/login">Volver a iniciar sesión</Link>
        </Button>
      </div>
    )
  }

  return (
    <div>
      <Link href="/login" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Volver
      </Link>
      <h1 className="font-display text-3xl font-medium tracking-tight">Recupera tu contraseña</h1>
      <p className="mt-1 text-sm text-muted-foreground">Te enviaremos un enlace para crear una nueva.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...describedBy("email", errors.email?.message)} {...register("email")} />
        </Field>
        {formError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formError}</p> : null}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : null}
          Enviar enlace
        </Button>
      </form>
    </div>
  )
}
