/** Mensajes en español para los errores de Supabase Auth. */
export function authErrorMessage(error: { message: string; code?: string; status?: number }): string {
  const code = error.code ?? ""
  const msg = error.message.toLowerCase()
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "Correo o contraseña incorrectos."
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return "Aún no confirmas tu correo. Abre el enlace que te enviamos y vuelve a intentarlo."
  if (code === "user_already_exists" || msg.includes("already registered")) return "Ya existe una cuenta con ese correo. Inicia sesión."
  if (code === "weak_password" || msg.includes("password should")) return "La contraseña es muy débil. Usa al menos 8 caracteres combinando letras y números."
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || error.status === 429) return "Se hicieron demasiados intentos. Espera unos minutos y vuelve a intentarlo."
  if (code === "same_password") return "La nueva contraseña debe ser distinta de la anterior."
  return "No pudimos completar la solicitud. Intenta de nuevo en unos minutos."
}
