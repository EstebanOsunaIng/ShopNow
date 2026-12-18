import { redirect } from "next/navigation"

/**
 * The root has no public page: each person reaches their area through the
 * login (superadmin → /superadmin, store staff → /dashboard). Customers enter
 * only through the link each store shares (/shop/[slug]).
 */
export default function Home() {
  redirect("/login")
}
