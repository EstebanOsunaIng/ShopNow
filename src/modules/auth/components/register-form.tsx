"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Field, describedBy } from "@/components/shared/field"

const schema = z
  .object({
    ownerName: z.string().min(3, "Ingresa tu nombre completo."),
    storeName: z.string().min(2, "Ingresa el nombre de tu tienda."),
    slug: z.string().regex(/^[a-z0-9-]{3,30}$/, "Usa de 3 a 30 letras minúsculas, números o guiones."),
    email: z.email("Ingresa un correo válido."),
    password: z.string().min(8, "Mínimo 8 caracteres."),
    confirm: z.string(),
    terms: z.boolean().refine((v) => v, "Debes aceptar los términos para continuar."),
  })
  .refine((v) => v.password === v.confirm, { message: "Las contraseñas no coinciden.", path: ["confirm"] })

type Values = z.infer<typeof schema>

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30)
}

export function RegisterForm() {
  const router = useRouter()
  const { register, handleSubmit, setValue, control, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { ownerName: "", storeName: "", slug: "", email: "", password: "", confirm: "", terms: false },
  })
  const slug = useWatch({ control, name: "slug" })
  const terms = useWatch({ control, name: "terms" })

  async function onSubmit(values: Values) {
    await new Promise((r) => setTimeout(r, 700))
    toast.success(`Tienda “${values.storeName}” creada (simulado).`, { description: "En la demo continuarás con la tienda Casa Olivo." })
    router.push("/select-store")
  }

  const storeField = register("storeName")

  return (
    <div>
      <h1 className="font-display text-3xl font-medium tracking-tight">Registra tu tienda</h1>
      <p className="mt-1 text-sm text-muted-foreground">14 días de prueba. Sin tarjeta de crédito.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Field label="Tu nombre" htmlFor="ownerName" error={errors.ownerName?.message} required>
          <Input autoComplete="name" {...describedBy("ownerName", errors.ownerName?.message)} {...register("ownerName")} />
        </Field>
        <Field label="Nombre de la tienda" htmlFor="storeName" error={errors.storeName?.message} required>
          <Input
            {...describedBy("storeName", errors.storeName?.message)}
            {...storeField}
            onChange={(e) => {
              void storeField.onChange(e)
              setValue("slug", slugify(e.target.value))
            }}
          />
        </Field>
        <Field label="Dirección de tu catálogo" htmlFor="slug" error={errors.slug?.message} hint={`shopnow.app/shop/${slug || "tu-tienda"}`} required>
          <Input {...describedBy("slug", errors.slug?.message)} {...register("slug")} />
        </Field>
        <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" {...describedBy("email", errors.email?.message)} {...register("email")} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Contraseña" htmlFor="password" error={errors.password?.message} required>
            <Input type="password" autoComplete="new-password" {...describedBy("password", errors.password?.message)} {...register("password")} />
          </Field>
          <Field label="Confirmar" htmlFor="confirm" error={errors.confirm?.message} required>
            <Input type="password" autoComplete="new-password" {...describedBy("confirm", errors.confirm?.message)} {...register("confirm")} />
          </Field>
        </div>
        <div>
          <div className="flex items-start gap-2">
            <Checkbox id="terms" className="mt-0.5" checked={terms} onCheckedChange={(v) => setValue("terms", v === true, { shouldValidate: true })} aria-invalid={errors.terms ? true : undefined} />
            <Label htmlFor="terms" className="text-sm leading-snug font-normal">Acepto los términos del servicio y la política de tratamiento de datos (documentos pendientes de definir).</Label>
          </div>
          {errors.terms ? <p role="alert" className="mt-1 text-xs text-danger">{errors.terms.message}</p> : null}
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : null}
          Crear tienda
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        ¿Ya tienes cuenta? <Link href="/login" className="font-medium text-highlight hover:underline">Inicia sesión</Link>
      </p>
    </div>
  )
}
