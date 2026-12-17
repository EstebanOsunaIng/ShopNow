"use client"

import { useRef } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { Field, describedBy } from "@/components/shared/field"
import { StoreMonogram } from "@/components/shared/brand"
import { useCollection } from "@/stores/demo-store"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { ShareStoreLink } from "@/modules/storefront/components/share-store-link"
import { SettingsNav } from "./settings-nav"

const schema = z.object({
  name: z.string().min(2, "Ingresa el nombre comercial."),
  tagline: z.string().max(80, "Máximo 80 caracteres."),
  description: z.string().max(400, "Máximo 400 caracteres."),
  taxId: z.string().regex(/^[\d.]{6,15}-?\d?$/, "NIT no válido."),
  city: z.string().min(2, "Ingresa la ciudad."),
  address: z.string().min(5, "Ingresa la dirección."),
  phone: z.string().regex(/^[\d\s+]{7,15}$/, "Teléfono no válido."),
  whatsapp: z.string().regex(/^[\d\s+]{7,15}$/, "Número no válido."),
  email: z.email("Correo no válido."),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color hexadecimal, ej. #4B5A3A"),
})
type Values = z.infer<typeof schema>

export function BusinessSettings() {
  const stores = useCollection("stores")
  const store = stores[0]
  const { run, pending } = useAction()
  const fileRef = useRef<HTMLInputElement>(null)
  const { register, handleSubmit, control, setValue, formState: { errors, isDirty }, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: store.name, tagline: store.tagline, description: store.description, taxId: store.taxId, city: store.city, address: store.address, phone: store.phone, whatsapp: store.whatsapp, email: store.email, brandColor: store.brandColor },
  })
  const watchedName = useWatch({ control, name: "name" })
  const brandColor = useWatch({ control, name: "brandColor" })

  async function onSubmit(values: Values) {
    const ok = await run(() => services.settings.updateStore(values), "Datos del negocio actualizados")
    if (ok) reset(values)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <PageHeader
        title="Configuración"
        description="Perfil del negocio, datos de contacto e identidad de la tienda virtual."
        actions={<Button type="submit" disabled={pending || !isDirty}>{pending ? <Loader2 className="animate-spin" /> : null}Guardar cambios</Button>}
      />
      <SettingsNav />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Section title="Perfil del negocio">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nombre comercial" htmlFor="name" error={errors.name?.message} required><Input {...describedBy("name", errors.name?.message)} {...register("name")} /></Field>
              <Field label="NIT" htmlFor="taxId" error={errors.taxId?.message} required><Input {...describedBy("taxId", errors.taxId?.message)} {...register("taxId")} /></Field>
              <Field label="Eslogan" htmlFor="tagline" error={errors.tagline?.message} className="sm:col-span-2"><Input {...describedBy("tagline", errors.tagline?.message)} {...register("tagline")} /></Field>
              <Field label="Descripción" htmlFor="description" error={errors.description?.message} hint="Se muestra en la página de inicio de la tienda virtual." className="sm:col-span-2"><Textarea rows={3} {...describedBy("description", errors.description?.message)} {...register("description")} /></Field>
            </div>
          </Section>
          <Section title="Contacto y ubicación">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Ciudad" htmlFor="city" error={errors.city?.message} required><Input {...describedBy("city", errors.city?.message)} {...register("city")} /></Field>
              <Field label="Dirección" htmlFor="address" error={errors.address?.message} required><Input {...describedBy("address", errors.address?.message)} {...register("address")} /></Field>
              <Field label="Teléfono" htmlFor="phone" error={errors.phone?.message} required><Input type="tel" {...describedBy("phone", errors.phone?.message)} {...register("phone")} /></Field>
              <Field label="WhatsApp" htmlFor="whatsapp" error={errors.whatsapp?.message} required hint="Para coordinar pedidos y pagos."><Input type="tel" {...describedBy("whatsapp", errors.whatsapp?.message)} {...register("whatsapp")} /></Field>
              <Field label="Correo" htmlFor="email" error={errors.email?.message} required className="sm:col-span-2"><Input type="email" {...describedBy("email", errors.email?.message)} {...register("email")} /></Field>
            </div>
          </Section>
          <Section title="Moneda y comprobantes">
            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs text-muted-foreground">Moneda</p><p className="mt-0.5">Peso colombiano (COP)</p></div>
              <div><p className="text-xs text-muted-foreground">Comprobante de venta</p><p className="mt-0.5">Comprobante interno (no es factura electrónica)</p></div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">La facturación electrónica DIAN requiere validar normativa vigente y un proveedor tecnológico autorizado. Está fuera del alcance del prototipo.</p>
          </Section>
        </div>
        <div className="space-y-4">
          <Section title="Logo e identidad">
            <div className="flex items-center gap-4">
              <StoreMonogram name={watchedName || store.name} color={brandColor} className="size-16 text-lg" />
              <div>
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload /> Subir logo</Button>
                <p className="mt-1 text-xs text-muted-foreground">PNG o SVG, máx. 1 MB</p>
              </div>
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/svg+xml" className="sr-only" aria-label="Seleccionar logo" onChange={(e) => { if (e.target.files?.[0]) toast.success("Logo recibido (simulado)", { description: "En el backend se guardará en Supabase Storage." }); e.target.value = "" }} />
            <Field label="Color de marca" htmlFor="brandColor" error={errors.brandColor?.message} className="mt-4">
              <div className="flex gap-2">
                <input type="color" aria-label="Selector de color" value={brandColor} onChange={(e) => setValue("brandColor", e.target.value, { shouldDirty: true, shouldValidate: true })} className="h-9 w-12 cursor-pointer rounded-md border bg-background p-1" />
                <Input className="font-mono" {...describedBy("brandColor", errors.brandColor?.message)} {...register("brandColor")} />
              </div>
            </Field>
          </Section>
          <Section title="Tienda virtual" description="Comparte el catálogo con tus clientes.">
            <ShareStoreLink slug={store.slug} storeName={store.name} />
          </Section>
        </div>
      </div>
    </form>
  )
}
