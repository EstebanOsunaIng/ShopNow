# ADR 0001 · Stack del prototipo

- Estado: aceptada
- Fecha: 2026-12-17

## Contexto

La fase 0 necesita un prototipo navegable, sin backend, que luego evolucione hacia Supabase sin reescribir la UI.

## Decisiones

1. **Next.js 16 (App Router) con TypeScript estricto, Tailwind CSS v4 y shadcn/ui.** Se mantienen `cacheComponents` y `partialPrefetching` de la plantilla de `create-next-app`.
2. **Componentes shadcn/ui copiados desde el repositorio oficial de GitHub.** El registro `ui.shadcn.com` no era accesible desde el entorno de desarrollo; los archivos se tomaron de `shadcn-ui/ui` (estilo new-york v4) y se ajustaron sus imports. Son equivalentes a los que genera la CLI.
3. **Zustand para el estado de demostración.** Hace falta compartir datos mutables entre áreas (una venta en POS debe verse en inventario, caja y reportes). Un store pequeño con selectores es más simple que un contexto con reducer. En la fase de backend se reemplaza por consultas al servidor.
4. **Tabla de datos propia en lugar de TanStack Table.** Con los volúmenes del prototipo (cientos de filas) basta con orden, paginación y filas enlazables. TanStack se instaló y se retiró para no agregar una dependencia sin uso real; se puede incorporar si se necesitan columnas configurables o paginación del servidor.
5. **Recharts** para gráficas, **React Hook Form + Zod** para formularios, **Lucide** para iconos, **Sonner** para notificaciones.
6. **Servicios detrás de contratos.** La UI llama a `services.*`, que hoy es un adaptador en memoria con latencia simulada.

## Consecuencias

- Los datos se reinician al recargar la página.
- Cambiar al backend implica implementar `contracts.ts` con Server Actions o route handlers y RLS, sin cambiar los componentes.
