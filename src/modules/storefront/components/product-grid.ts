/**
 * Clases de la grilla de productos de la tienda virtual según cuántas prendas muestra.
 * Con 5 o más se reparte en columnas (2 → 4 → 5). Con pocas, las tarjetas se agrandan y
 * se centran para que una tienda que está empezando no se vea vacía en pantallas grandes.
 */
const FEW: Record<number, string> = {
  1: "grid grid-cols-[minmax(0,420px)] justify-center",
  2: "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-[repeat(2,minmax(0,400px))] md:justify-center md:gap-x-8",
  3: "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-[repeat(3,minmax(0,380px))] md:justify-center md:gap-x-8",
  4: "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-[repeat(4,minmax(0,360px))] md:justify-center md:gap-x-6 xl:gap-x-8",
}

/** `maxCols5` oculta la 5.ª tarjeta por debajo de xl, para filas completas en secciones de 5. */
export function productGridClass(count: number, { maxCols5 = false } = {}): string {
  if (count >= 1 && count <= 4) return FEW[count]
  const base = "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4 xl:gap-x-6 2xl:grid-cols-5"
  return maxCols5
    ? "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 xl:grid-cols-5 xl:gap-x-6 [&>*:nth-child(5)]:hidden xl:[&>*:nth-child(5)]:block"
    : base
}
