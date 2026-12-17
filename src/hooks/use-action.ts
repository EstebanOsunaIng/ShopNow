"use client"

import { useState } from "react"
import { toast } from "sonner"
import { DomainError } from "@/lib/errors"
import { isBackendEnabled } from "@/lib/supabase/config"

/**
 * Runs a service call (demo or Supabase) with pending state and user feedback.
 * Domain errors are shown verbatim; unexpected errors get a generic message.
 */
export function useAction() {
  const [pending, setPending] = useState(false)

  /**
   * Resolves to the service result, `true` for void services, or `undefined`
   * when the operation failed (so callers can simply check truthiness).
   */
  async function run<T>(fn: () => Promise<T>, success?: string | ((result: T) => string)): Promise<(T extends void ? true : T) | undefined> {
    setPending(true)
    try {
      const result = await fn()
      if (success) toast.success(typeof success === "function" ? success(result) : success, isBackendEnabled ? undefined : { description: "Operación simulada en el prototipo." })
      return (result === undefined ? true : result) as T extends void ? true : T
    } catch (error) {
      if (error instanceof DomainError) toast.error(error.message)
      else {
        console.error(error)
        toast.error(isBackendEnabled ? "No se pudo completar la operación. Revisa tu conexión e intenta de nuevo." : "Ocurrió un error inesperado en la demostración.")
      }
      return undefined
    } finally {
      setPending(false)
    }
  }

  return { run, pending }
}
