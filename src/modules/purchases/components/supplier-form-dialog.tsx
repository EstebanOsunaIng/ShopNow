"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, describedBy } from "@/components/shared/field"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import type { Supplier } from "@/types/domain"

const schema = z.object({
  name: z.string().min(3, "Ingresa la razón social."),
  contactName: z.string().min(3, "Ingresa el nombre del contacto."),
  email: z.email("Correo no válido."),
  phone: z.string().regex(/^[\d\s+]{7,15}$/, "Teléfono no válido."),
  city: z.string().min(2, "Ingresa la ciudad."),
  taxId: z.string().regex(/^[\d.]{6,15}-?\d?$/, "NIT no válido (ej. 900.555.301-1)."),
  categories: z.string(),
  leadTimeDays: z.number({ error: "Número" }).int().min(1, "Mínimo 1 día").max(120, "Máximo 120 días"),
})
type Values = z.infer<typeof schema>

export function SupplierFormDialog({ supplier, trigger }: { supplier?: Supplier; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const { run, pending } = useAction()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: supplier
      ? { ...supplier, categories: supplier.categories.join(", ") }
      : { name: "", contactName: "", email: "", phone: "", city: "", taxId: "", categories: "", leadTimeDays: 10 },
  })

  async function onSubmit(values: Values) {
    const saved = await run(
      () => services.purchases.saveSupplier({ ...values, categories: values.categories.split(",").map((c) => c.trim()).filter(Boolean) }, supplier?.id ?? null),
      supplier ? "Proveedor actualizado" : "Proveedor creado",
    )
    if (saved) {
      setOpen(false)
      if (!supplier) reset()
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{supplier ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
          <DialogDescription>Datos de contacto y condiciones de abastecimiento.</DialogDescription>
        </DialogHeader>
        <form id="supplier-form" onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-3 sm:grid-cols-2" noValidate>
          <Field label="Razón social" htmlFor="sup-name" error={errors.name?.message} required className="sm:col-span-2">
            <Input {...describedBy("sup-name", errors.name?.message)} {...register("name")} />
          </Field>
          <Field label="NIT" htmlFor="sup-tax" error={errors.taxId?.message} required>
            <Input {...describedBy("sup-tax", errors.taxId?.message)} {...register("taxId")} />
          </Field>
          <Field label="Ciudad" htmlFor="sup-city" error={errors.city?.message} required>
            <Input {...describedBy("sup-city", errors.city?.message)} {...register("city")} />
          </Field>
          <Field label="Contacto" htmlFor="sup-contact" error={errors.contactName?.message} required>
            <Input {...describedBy("sup-contact", errors.contactName?.message)} {...register("contactName")} />
          </Field>
          <Field label="Teléfono" htmlFor="sup-phone" error={errors.phone?.message} required>
            <Input type="tel" {...describedBy("sup-phone", errors.phone?.message)} {...register("phone")} />
          </Field>
          <Field label="Correo" htmlFor="sup-email" error={errors.email?.message} required className="sm:col-span-2">
            <Input type="email" {...describedBy("sup-email", errors.email?.message)} {...register("email")} />
          </Field>
          <Field label="Categorías que surte" htmlFor="sup-cats" hint="Separadas por coma" className="sm:col-span-2">
            <Input {...describedBy("sup-cats")} {...register("categories")} />
          </Field>
          <Field label="Tiempo de entrega (días)" htmlFor="sup-lead" error={errors.leadTimeDays?.message} required>
            <Input type="number" min={1} {...describedBy("sup-lead", errors.leadTimeDays?.message)} {...register("leadTimeDays", { valueAsNumber: true })} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="submit" form="supplier-form" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null}Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
