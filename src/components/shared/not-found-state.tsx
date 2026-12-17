import Link from "next/link"
import { SearchX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "./empty-state"

export function NotFoundState({ title, backHref, backLabel }: { title: string; backHref: string; backLabel: string }) {
  return (
    <div className="rounded-lg border bg-card">
      <EmptyState
        icon={SearchX}
        title={title}
        description="Es posible que el registro se haya creado en otra sesión de la demo (los datos se reinician al recargar)."
        action={<Button asChild variant="outline"><Link href={backHref}>{backLabel}</Link></Button>}
      />
    </div>
  )
}
