"use client"

import { Ban, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import type { Store } from "@/types/domain"

/** Activate / suspend a tenant. Every change is written to the platform audit log. */
export function StoreStatusAction({ store, size = "sm" }: { store: Store; size?: "sm" | "default" }) {
  const { run } = useAction()
  if (store.status === "suspended") {
    return (
      <ConfirmDialog
        trigger={<Button size={size} variant="outline"><CheckCircle2 /> Activar</Button>}
        title={`Activar ${store.name}`}
        description="La tienda recupera el acceso al panel y su catálogo público vuelve a estar disponible."
        confirmLabel="Activar tienda"
        reasonLabel="Motivo de la reactivación"
        onConfirm={(reason) => run(() => services.platform.setStoreStatus(store.id, "active", reason), `${store.name} quedó activa`)}
      />
    )
  }
  return (
    <ConfirmDialog
      trigger={<Button size={size} variant="outline" className="text-danger hover:text-danger"><Ban /> Suspender</Button>}
      title={`Suspender ${store.name}`}
      description="El equipo de la tienda no podrá operar y su catálogo público mostrará un aviso de tienda no disponible. Los datos no se eliminan."
      confirmLabel="Suspender tienda"
      destructive
      reasonLabel="Motivo de la suspensión"
      onConfirm={(reason) => run(() => services.platform.setStoreStatus(store.id, "suspended", reason), `${store.name} quedó suspendida`)}
    />
  )
}
