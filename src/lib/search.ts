/** Case- and accent-insensitive normalisation for client-side search. */
export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export function matches(query: string, ...fields: (string | undefined | null)[]): boolean {
  const q = normalize(query)
  if (!q) return true
  return normalize(fields.filter(Boolean).join(" ")).includes(q)
}
