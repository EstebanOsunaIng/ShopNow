# Arquitectura

## Visión general

Aplicación Next.js (App Router) con tres áreas separadas, cada una con su propio layout:

| Área | Layout | Público |
| --- | --- | --- |
| Panel de la tienda | `src/app/(admin)/layout.tsx` → `AdminShell` | Equipo de la tienda (OWNER, ADMIN, SELLER) |
| Tienda virtual | `src/app/shop/[slug]/layout.tsx` → `StorefrontShell` | Compradores finales |
| Superadmin | `src/app/superadmin/layout.tsx` → `PlatformShell` | Equipo de la plataforma |

Las pantallas de autenticación usan `src/app/(auth)/layout.tsx`.

## Estructura de carpetas

```
src/
  app/                 Rutas. Las páginas son delgadas: solo metadata y el componente del módulo.
  components/
    ui/                Componentes shadcn/ui (copiados al repositorio, ver ADR 0001).
    layout/            Shell del panel de tienda (sidebar, topbar, búsqueda, notificaciones).
    shared/            Componentes reutilizables: DataTable, StatCard, PageHeader, StatusBadge, ConfirmDialog...
  modules/<módulo>/
    components/        Vistas y componentes del módulo (presentación).
    domain/            Reglas de negocio puras, sin React ni estado global.
  services/
    contracts.ts       Interfaces de servicios que la UI consume.
    index.ts           Adaptador mock actual (`services`), con latencia simulada.
    mock/              Mutaciones puras sobre la base en memoria.
    demo-database.ts   Forma del conjunto de datos de demostración.
  stores/              Estado global con Zustand (base de demostración, carrito).
  mocks/               Datos simulados deterministas.
  hooks/               Hooks transversales (useAction, useLookups).
  lib/                 Utilidades (formato, reloj de demo, errores de dominio, búsqueda).
  config/              Etiquetas de estados y navegación.
  types/               Tipos de dominio compartidos.
```

## Flujo de datos

1. La UI lee colecciones con `useCollection("products")` desde el store de demostración.
2. Las operaciones llaman a `services.<dominio>.<acción>()` mediante `useAction`, que muestra estado de carga y notificaciones.
3. El adaptador mock ejecuta una función pura `(db, input) → { patch, result }` y aplica el parche de forma atómica.
4. Las reglas de negocio (stock disponible, descuentos, transiciones de pedido) viven en `modules/*/domain` y en `services/mock`, nunca en los componentes.

En la fase de backend, `services/index.ts` se reemplaza por un adaptador que llame a Server Actions o route handlers. Los componentes no deberían cambiar porque dependen de `contracts.ts`.

## Rutas dinámicas

Con `cacheComponents` activo, las rutas con parámetros usan `generateStaticParams` con los ids de demostración y resuelven `params` dentro de `<Suspense>`, con el componente cliente que lee los datos del store.

## Determinismo

Los datos simulados usan un generador pseudoaleatorio con semilla fija y una fecha de referencia (`DEMO_NOW`), formateada siempre en America/Bogota, para que el HTML del servidor y del cliente coincida.
