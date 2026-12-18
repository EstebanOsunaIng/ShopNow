"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Field, describedBy } from "@/components/shared/field"
import { DemoNotice } from "@/components/shared/demo-notice"
import { isBackendEnabled, supabase } from "@/lib/supabase/client"
import { authErrorMessage } from "./auth-errors"
import { useDemoStore } from "@/stores/demo-store"
import { homeRouteFor } from "../home-route"

/** Only same-site paths are accepted as `?next=` targets. */
function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null
}

const schema = z.object({
  email: z.email("Ingresa un correo válido."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
  remember: z.boolean(),
})

type Values = z.infer<typeof schema>

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [show, setShow] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  // With a real backend, first check whether there is already a session.
  const [checking, setChecking] = useState(isBackendEnabled)
  const { register, handleSubmit, setValue, control, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: isBackendEnabled
      ? { email: "", password: "", remember: true }
      : { email: "mariana@casaolivo.example", password: "demo-1234", remember: true },
  })
  const remember = useWatch({ control, name: "remember" })

  // Clear any store data left in memory by a previous session in this tab,
  // and send an already signed-in user straight to the area of their role.
  useEffect(() => {
    if (!isBackendEnabled) return
    useDemoStore.getState().reset()
    let cancelled = false
    void (async () => {
      try {
        const { data } = await supabase().auth.getSession()
        const user = data.session?.user
        if (user) {
          const target = safeNext(params.get("next")) ?? (await homeRouteFor(user.id))
          if (!cancelled) router.replace(target)
          return
        }
      } catch (error) {
        console.error(error)
      }
      if (!cancelled) setChecking(false)
    })()
    return () => {
      cancelled = true
    }
  }, [params, router])

  async function onSubmit(values: Values) {
    setFormError(null)
    if (!isBackendEnabled) {
      await new Promise((r) => setTimeout(r, 600))
      router.push("/select-store")
      return
    }
    const { data, error } = await supabase().auth.signInWithPassword({ email: values.email, password: values.password })
    if (error) {
      setFormError(authErrorMessage(error))
      return
    }
    let target = safeNext(params.get("next"))
    if (!target) {
      try {
        target = await homeRouteFor(data.user.id)
      } catch (lookupError) {
        console.error(lookupError)
        target = "/select-store"
      }
    }
    router.push(target)
  }

  if (checking) {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Verificando sesión…
      </p>
    )
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="font-display text-4xl font-medium tracking-tight">
          Bienvenido <em className="text-highlight">de nuevo</em>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Ingresa al panel de tu tienda.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message}>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="email" autoComplete="email" className="h-11 bg-card/80 pl-9" {...describedBy("email", errors.email?.message)} {...register("email")} />
          </div>
        </Field>
        <Field label="Contraseña" htmlFor="password" error={errors.password?.message}>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type={show ? "text" : "password"} autoComplete="current-password" className="h-11 bg-card/80 pr-9 pl-9" {...describedBy("password", errors.password?.message)} {...register("password")} />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Checkbox id="remember" checked={remember} onCheckedChange={(v) => setValue("remember", v === true)} />
            <Label htmlFor="remember" className="text-sm font-normal">Recordarme</Label>
          </div>
          <Link href="/forgot-password" className="text-sm font-medium text-highlight hover:underline">¿Olvidaste tu contraseña?</Link>
        </div>
        {formError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formError}</p> : null}
        <Button type="submit" size="lg" className="h-11 w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : null}
          {isSubmitting ? "Ingresando…" : <>Ingresar <ArrowRight /></>}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        ¿Aún no tienes cuenta? <Link href="/register" className="font-medium text-highlight hover:underline">Registra tu tienda</Link>
      </p>
      {isBackendEnabled ? null : <DemoNotice className="mt-6">Credenciales de demostración precargadas. No se valida contra ningún servidor.</DemoNotice>}
    </div>
  )
}
