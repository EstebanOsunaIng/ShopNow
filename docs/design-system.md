# Sistema de diseño

Los tokens están en `src/app/globals.css` (Tailwind CSS v4, colores en OKLCH).

## Base

- **Neutros**: grises fríos para fondo, bordes y texto secundario.
- **Primario**: índigo profundo, usado en acciones principales y estados activos de navegación.
- **Semánticos**: `success`, `warning`, `danger`, `info`, cada uno con variante `-soft` para fondos de insignias y avisos.
- **Plataforma**: `--platform*`, tonos oscuros para la barra lateral del superadmin, para diferenciarla del panel de tienda.
- **Tipografía**: Geist (interfaz), Geist Mono (códigos y SKU), Fraunces (titulares de la tienda virtual).

## Tienda virtual

Cada tienda define `brandColor`. El layout lo expone como `--brand` y la tienda virtual lo usa en botones y acentos, sobre un fondo cálido claro.

El inicio usa `HeroWall`: titular con serifa sobre un muro 3D cóncavo de productos (inspirado en "Work Wall Hero" de 21st.dev, recreado sin código de terceros). Gira solo, se puede arrastrar o deslizar con inercia, se pausa al pasar el cursor o con foco, responde a las flechas del teclado y queda quieto con `prefers-reduced-motion`.

Las tarjetas de producto (`ProductCard`, inspiradas en "Product Reveal Card" de 21st.dev) muestran una segunda imagen al pasar el cursor y un panel de agregado rápido con las tallas disponibles del color elegido. En pantallas táctiles el panel se abre con el botón +. Las tallas sin unidades aparecen tachadas.

## Acceso

Las pantallas de autenticación usan `AuthShell`: tarjeta translúcida sobre un fondo con degradados suaves en movimiento (inspirado en "Vesper Glass Auth" de 21st.dev). Las animaciones se detienen con `prefers-reduced-motion`.

## Gráficas

Paleta categórica en orden fijo (`--chart-1` a `--chart-5`): `#257de0`, `#f47230`, `#00b894`, `#f2a600`, `#ee7fac`. Reglas:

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
