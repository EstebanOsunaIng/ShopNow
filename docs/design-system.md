# Sistema de diseño

Los tokens están en `src/app/globals.css` (Tailwind CSS v4). Modo claro con la paleta "Salvia" (basada en el tema Sage Garden de 21st.dev, con más contraste) y modo oscuro con la paleta "Arena y tinta", inspirada en tiendas como Aesop, ARKET y COS.

## Base

- **Neutros**: en claro, verde salvia para fondo (`#e6e9e0`) y barra lateral (`#d9dfcf`), con tarjetas casi blancas (`#f8f9f4`) para que se separen del fondo. En oscuro, piedra cálida.
- **Primario**: tinta verde oscura (`#2c3a30`), usada en botones principales. En modo oscuro se invierte a crema.
- **Highlight**: salvia (`--highlight`, `#4f6b57`) en claro y terracota (`#e2865f`) en oscuro para enlaces, íconos de acento, foco e insignias destacadas. Usa `text-highlight` en vez de `text-primary` para acentos.
- **Semánticos**: `success`, `warning`, `danger`, `info`, cada uno con variante `-soft` para fondos de insignias y avisos.
- **Plataforma**: `--platform*`, tonos oscuros para la barra lateral del superadmin, para diferenciarla del panel de tienda.
- **Tipografía**: Geist (interfaz), Geist Mono (códigos y SKU), Fraunces (titulares de la tienda virtual).

## Modo claro y oscuro

- Los tokens oscuros viven en la clase `.dark` de `<html>`. Los componentes usan tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-foreground/10`), nunca colores fijos como `bg-white` o `text-neutral-*`.
- `ThemeToggle` (`src/components/shared/theme-toggle.tsx`) está en la cabecera del panel, la tienda virtual, el acceso, el superadmin y la portada. Cambia el tema con un "circle reveal": el nuevo tema crece como un círculo desde el botón (View Transitions API). Sin soporte del navegador o con movimiento reducido, el cambio es inmediato.
- La elección se guarda en `localStorage` (`shopnow-theme`). Sin elección, se usa la preferencia del sistema. Un script en el layout raíz aplica el tema antes de pintar, sin parpadeo.
- Las gráficas usan pasos oscuros validados de los mismos tonos (`--chart-*` dentro de `.dark`).
- El comprobante de venta se mantiene blanco en ambos modos porque representa papel.

## Tienda virtual

Todas las secciones de la tienda usan la utilidad `shop-container` (máximo 1760 px, márgenes que crecen con la pantalla) para que cabecera, contenido y pie queden alineados. Las grillas de productos pasan de 2 columnas en móvil a 3–4 en escritorio y 5 en pantallas grandes (≥ 1280 px). El panel admin usa un ancho máximo de 1600 px. Con 4 prendas o menos (`productGridClass` en `product-grid.ts`) las tarjetas se agrandan y se centran; el catálogo oculta los filtros, el inicio oculta categorías vacías y no repite prendas entre "Favoritos" y "Recién llegados", y el muro 3D repite las prendas hasta llenarse.

Cada tienda define `brandColor`. El layout lo expone como `--brand` y la tienda virtual lo usa en botones y fondos de acento. Para textos e íconos se usa `--brand-ink`, que en modo oscuro aclara el color de marca para conservar el contraste.

El inicio usa `HeroWall`: titular con serifa sobre un muro 3D cóncavo de productos (inspirado en "Work Wall Hero" de 21st.dev, recreado sin código de terceros). Gira solo, se puede arrastrar o deslizar con inercia, se pausa al pasar el cursor o con foco, responde a las flechas del teclado y queda quieto con `prefers-reduced-motion`.

Las tarjetas de producto (`ProductCard`, inspiradas en "Product Reveal Card" de 21st.dev) muestran una segunda imagen al pasar el cursor y un panel de agregado rápido con las tallas disponibles del color elegido. En pantallas táctiles el panel se abre con el botón +. Las tallas sin unidades aparecen tachadas.

## Acceso

Las pantallas de autenticación usan `AuthShell`: tarjeta translúcida sobre un fondo con degradados suaves en movimiento (inspirado en "Vesper Glass Auth" de 21st.dev). Las animaciones se detienen con `prefers-reduced-motion`.

## Gráficas

Paleta categórica en orden fijo (`--chart-1` a `--chart-5`): `#257de0`, `#f47230`, `#00b894`, `#f2a600`, `#ee7fac` (en oscuro: `#338ced`, `#e76624`, `#00a888`, `#d28e05`, `#e24d8b`). Reglas:

- Un solo eje Y por gráfica; nunca ejes dobles.
- Leyenda cuando hay dos o más series.
- Tooltips en todas las gráficas interactivas.
- Los textos usan los colores de texto, no el color de la serie.
- Los colores de estado no se usan como series.

## Componentes compartidos

`src/components/shared`: `DataTable` (orden, paginación, filas enlazables), `StatCard`, `PageHeader`, `Section`, `StatusBadge`, `EmptyState`, `ConfirmDialog` (con motivo opcional para auditoría), `DemoNotice`/`DemoBadge` (marca operaciones simuladas), `GarmentArt` (ilustraciones de prendas en lugar de fotos), `Field` (etiqueta, ayuda y error accesibles).

## Accesibilidad

- Enlace "Saltar al contenido" en cada layout.
- Etiquetas y `aria-describedby` en todos los campos de formulario; errores con `role="alert"`.
- Estados nunca solo por color: las insignias llevan texto.
- Diseño mobile-first para la tienda virtual; el POS tiene un carrito inferior en móvil.
