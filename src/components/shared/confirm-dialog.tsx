"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { buttonVariants } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"

interface ConfirmDialogProps {
  trigger: React.ReactNode
  title: string
  description: React.ReactNode
  confirmLabel: string
  destructive?: boolean
  /** When set, asks for a mandatory reason (audit trail) */
  reasonLabel?: string
  onConfirm: (reason: string) => Promise<unknown> | void
}

export function ConfirmDialog({ trigger, title, description, confirmLabel, destructive, reasonLabel, onConfirm }: ConfirmDialogProps) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [pending, setPending] = useState(false)
  const blocked = Boolean(reasonLabel) && reason.trim().length < 5

  return (
    <AlertDialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setReason("") }}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild><div>{description}</div></AlertDialogDescription>
        </AlertDialogHeader>
        {reasonLabel ? (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-reason">{reasonLabel}</Label>
            <Textarea id="confirm-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mínimo 5 caracteres" rows={3} />
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || blocked}
            className={destructive ? buttonVariants({ variant: "destructive" }) : undefined}
            onClick={async (event) => {
              event.preventDefault()
              setPending(true)
              try {
                await onConfirm(reason.trim())
                setOpen(false)
                setReason("")
              } finally {
                setPending(false)
              }
            }}
          >
            {pending ? <Loader2 className="animate-spin" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
