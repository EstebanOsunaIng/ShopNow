"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, describedBy } from "@/components/shared/field"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import type { Customer } from "@/types/domain"

const schema = z.object({
  name: z.string().min(3, "Ingresa nombre y apellido."),
  email: z.email("Correo no válido."),
  phone: z.string().regex(/^[\d\s+]{7,15}$/, "Teléfono no válido."),
  city: z.string().min(2, "Ingresa la ciudad."),
  document: z.string().max(30),
  preferredSize: z.string().max(6),
  notes: z.string().max(300, "Máximo 300 caracteres."),
})
type Values = z.infer<typeof schema>

export function CustomerFormDialog({ customer, trigger }: { customer?: Customer; trigger: React.ReactNode }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const { run, pending } = useAction()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: customer
      ? { name: customer.name, email: customer.email, phone: customer.phone, city: customer.city, document: customer.document, preferredSize: customer.preferredSize ?? "", notes: customer.notes }
      : { name: "", email: "", phone: "", city: "Medellín", document: "", preferredSize: "", notes: "" },
  })

  async function onSubmit(values: Values) {
    const saved = await run(() => services.customers.save(values, customer?.id ?? null), customer ? "Cliente actualizado" : "Cliente creado")
    if (saved) {
      setOpen(false)
      if (!customer) {
        reset()
        router.push(`/customers/${saved.id}`)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{customer ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
          <DialogDescription>Solicita solo los datos necesarios y con autorización del cliente.</DialogDescription>
        </DialogHeader>
        <form id="customer-form" onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-3 sm:grid-cols-2" noValidate>
          <Field label="Nombre completo" htmlFor="c-name" error={errors.name?.message} required className="sm:col-span-2">
            <Input autoComplete="off" {...describedBy("c-name", errors.name?.message)} {...register("name")} />
          </Field>
          <Field label="Correo" htmlFor="c-email" error={errors.email?.message} required>
            <Input type="email" autoComplete="off" {...describedBy("c-email", errors.email?.message)} {...register("email")} />
          </Field>
          <Field label="Celular" htmlFor="c-phone" error={errors.phone?.message} required>
            <Input type="tel" autoComplete="off" {...describedBy("c-phone", errors.phone?.message)} {...register("phone")} />
          </Field>
          <Field label="Ciudad" htmlFor="c-city" error={errors.city?.message} required>
            <Input {...describedBy("c-city", errors.city?.message)} {...register("city")} />
          </Field>
          <Field label="Documento" htmlFor="c-doc" hint="Opcional">
            <Input {...describedBy("c-doc")} {...register("document")} />
          </Field>
          <Field label="Talla preferida" htmlFor="c-size" hint="Opcional">
            <Input {...describedBy("c-size")} {...register("preferredSize")} />
          </Field>
          <Field label="Notas" htmlFor="c-notes" error={errors.notes?.message} className="sm:col-span-2">
            <Textarea rows={2} {...describedBy("c-notes", errors.notes?.message)} {...register("notes")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="submit" form="customer-form" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null}Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
