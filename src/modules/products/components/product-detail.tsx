"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Barcode, ExternalLink, Pencil, Power } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatusBadge } from "@/components/shared/status-badge"
import { GarmentArt } from "@/components/shared/garment-art"
import { DetailList } from "@/components/shared/detail-list"
import { StatCard } from "@/components/shared/stat-card"
import { EmptyState } from "@/components/shared/empty-state"
import { NotFoundState } from "@/components/shared/not-found-state"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { MOVEMENT_TYPE, PRODUCT_STATUS } from "@/config/labels"
import { formatDate, formatDateTime, formatMoney, formatPercent } from "@/lib/format"
import { availableStock, stockLevel, STOCK_LEVEL_LABEL } from "@/modules/inventory/domain/stock"
import { marginOf, sortBySize, variantLabel } from "../domain/variants"
import { DEMO_STORE_SLUG } from "@/mocks/ids"
import { ReferenceLink } from "@/modules/inventory/components/reference-link"
import { cn } from "@/lib/utils"

const LEVEL_TONE = { ok: "success", low: "warning", out: "danger" } as const

export function ProductDetail({ id }: { id: string }) {
  const products = useCollection("products")
  const movements = useCollection("movements")
  const sales = useCollection("sales")
  const { categoryById, variantsByProduct, reserved, userById } = useLookups()
  const { run } = useAction()
  const product = products.find((p) => p.id === id)
  const [activeImage, setActiveImage] = useState(0)

  const variants = useMemo(() => sortBySize(variantsByProduct.get(id) ?? []), [variantsByProduct, id])
  const productMovements = useMemo(() => movements.filter((m) => m.productId === id), [movements, id])
  const productSales = useMemo(
    () =>
      sales
        .filter((s) => s.status !== "voided" && s.items.some((i) => i.productId === id))
        .slice(-40)
        .reverse(),
    [sales, id],
  )

  if (!product) return <NotFoundState title="Producto no encontrado" backHref="/products" backLabel="Ver productos" />

  const totalStock = variants.reduce((a, v) => a + v.stock, 0)
  const totalReserved = variants.reduce((a, v) => a + (reserved.get(v.id) ?? 0), 0)
  const unitsSold = productSales.reduce((a, s) => a + s.items.filter((i) => i.productId === id).reduce((x, i) => x + i.quantity, 0), 0)
  const image = product.images[Math.min(activeImage, product.images.length - 1)]

  return (
    <>
      <PageHeader
        back={{ href: "/products", label: "Productos" }}
        title={product.name}
        meta={<StatusBadge tone={PRODUCT_STATUS[product.status].tone}>{PRODUCT_STATUS[product.status].label}</StatusBadge>}
        description={<span className="font-mono">{product.sku}</span>}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/shop/${DEMO_STORE_SLUG}/product/${product.id}`} target="_blank"><ExternalLink /> Ver en tienda</Link>
            </Button>
            <ConfirmDialog
              trigger={<Button variant="outline"><Power /> {product.status === "active" ? "Desactivar" : "Activar"}</Button>}
              title={product.status === "active" ? "¿Desactivar producto?" : "¿Activar producto?"}
              description={product.status === "active" ? "Dejará de aparecer en el punto de venta y en la tienda virtual. El historial se conserva." : "Volverá a estar disponible para la venta."}
              confirmLabel={product.status === "active" ? "Desactivar" : "Activar"}
              onConfirm={() => run(() => services.products.setStatus(product.id, product.status === "active" ? "inactive" : "active"), "Estado actualizado")}
            />
            <Button asChild><Link href={`/products/${product.id}/edit`}><Pencil /> Editar</Link></Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Existencias" value={`${totalStock} u.`} hint={`${variants.length} variantes`} />
        <StatCard label="Reservadas en pedidos" value={`${totalReserved} u.`} hint="Pedidos en curso" />
        <StatCard label="Margen bruto" value={formatPercent(marginOf(product.price, product.cost))} hint={`${formatMoney(product.price - product.cost)} por unidad`} />
        <StatCard label="Vendidas (recientes)" value={`${unitsSold} u.`} hint="Últimas 40 ventas" />
      </div>

      <Tabs defaultValue="summary" className="mt-6">
        <TabsList variant="line" className="w-full justify-start overflow-x-auto border-b pb-1">
          <TabsTrigger value="summary" className="flex-none">Resumen</TabsTrigger>
          <TabsTrigger value="variants" className="flex-none">Variantes y existencias</TabsTrigger>
          <TabsTrigger value="movements" className="flex-none">Movimientos ({productMovements.length})</TabsTrigger>
          <TabsTrigger value="sales" className="flex-none">Ventas</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
            <Section>
              <GarmentArt glyph={product.glyph} tone={image.tone} src={image.url} label={image.label} showLabel className="w-full rounded-lg" />
              <div className="mt-3 grid grid-cols-5 gap-2" role="tablist" aria-label="Imágenes">
                {product.images.map((img, index) => (
                  <button key={img.id} type="button" role="tab" aria-selected={index === activeImage} aria-label={`Imagen ${img.label}`} onClick={() => setActiveImage(index)} className={cn("rounded-md ring-offset-2 transition", index === activeImage ? "ring-2 ring-primary" : "opacity-80 hover:opacity-100")}>
                    <GarmentArt glyph={product.glyph} tone={img.tone} src={img.url} />
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Imágenes de demostración generadas localmente.</p>
            </Section>
            <div className="space-y-4">
              <Section title="Información">
                <p className="mb-4 text-sm text-muted-foreground">{product.description}</p>
                <DetailList
                  columns={2}
                  items={[
                    { label: "Categoría", value: categoryById.get(product.categoryId)?.name },
                    { label: "SKU base", value: <span className="font-mono">{product.sku}</span> },
                    { label: "Precio de venta", value: formatMoney(product.price) },
                    { label: "Precio de compra", value: formatMoney(product.cost) },
                    { label: "Destacado en tienda", value: product.featured ? "Sí" : "No" },
                    { label: "Última actualización", value: formatDate(product.updatedAt) },
                  ]}
                />
              </Section>
              <Section title="Existencias por color">
                <div className="space-y-3">
                  {[...new Set(variants.map((v) => v.color))].map((color) => {
                    const list = variants.filter((v) => v.color === color)
                    return (
                      <div key={color} className="flex flex-wrap items-center gap-2">
                        <span className="flex w-32 items-center gap-2 text-sm">
                          <span className="size-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: list[0].colorHex }} aria-hidden />
                          {color}
                        </span>
                        {list.map((v) => (
                          <span key={v.id} className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs", stockLevel(v) === "out" && "border-danger/30 bg-danger-soft text-danger", stockLevel(v) === "low" && "border-warning/30 bg-warning-soft text-warning")}>
                            <span className="font-medium">{v.size}</span>
                            <span className="tabular">{v.stock}</span>
                          </span>
                        ))}
                      </div>
                    )
                  })}
                </div>
              </Section>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="variants" className="mt-4">
          <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Variante</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="hidden md:table-cell">Código de barras</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Reservado</TableHead>
                  <TableHead className="text-right">Disponible</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Mínimo</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {variants.map((v) => {
                  const level = stockLevel(v)
                  return (
                    <TableRow key={v.id}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <span className="size-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: v.colorHex }} aria-hidden />
                          {variantLabel(v)}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{v.sku}</TableCell>
                      <TableCell className="hidden font-mono text-xs md:table-cell"><span className="inline-flex items-center gap-1"><Barcode className="size-3.5 text-muted-foreground" aria-hidden />{v.barcode}</span></TableCell>
                      <TableCell className="tabular text-right">{v.stock}</TableCell>
                      <TableCell className="tabular text-right text-muted-foreground">{reserved.get(v.id) ?? 0}</TableCell>
                      <TableCell className="tabular text-right font-medium">{availableStock(v, reserved)}</TableCell>
                      <TableCell className="tabular hidden text-right text-muted-foreground md:table-cell">{v.minStock}</TableCell>
                      <TableCell><StatusBadge tone={LEVEL_TONE[level]}>{STOCK_LEVEL_LABEL[level]}</StatusBadge></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Disponible = stock físico − unidades reservadas por pedidos en curso. Para modificar existencias registra una entrada, salida o ajuste en <Link href="/inventory/entries" className="text-highlight hover:underline">Inventario</Link>.</p>
        </TabsContent>

        <TabsContent value="movements" className="mt-4">
          <Section flush>
            {productMovements.length === 0 ? (
              <EmptyState title="Sin movimientos recientes" />
            ) : (
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Variante</TableHead>
                    <TableHead className="text-right">Cantidad</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                    <TableHead className="hidden md:table-cell">Referencia</TableHead>
                    <TableHead className="hidden md:table-cell">Usuario</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {productMovements.slice(0, 30).map((m) => {
                    const v = variants.find((x) => x.id === m.variantId)
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="text-muted-foreground">{formatDateTime(m.date)}</TableCell>
                        <TableCell><StatusBadge tone={MOVEMENT_TYPE[m.type].tone}>{MOVEMENT_TYPE[m.type].short}</StatusBadge></TableCell>
                        <TableCell>{v ? variantLabel(v) : "—"}</TableCell>
                        <TableCell className={cn("tabular text-right font-medium", m.quantity > 0 ? "text-success" : "text-foreground")}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</TableCell>
                        <TableCell className="tabular text-right">{m.balanceAfter}</TableCell>
                        <TableCell className="hidden md:table-cell">{m.reference ? <ReferenceLink reference={m.reference} /> : "—"}</TableCell>
                        <TableCell className="hidden text-muted-foreground md:table-cell">{userById.get(m.userId)?.name}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        <TabsContent value="sales" className="mt-4">
          <Section flush>
            {productSales.length === 0 ? (
              <EmptyState title="Este producto aún no tiene ventas" />
            ) : (
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Venta</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Variante</TableHead>
                    <TableHead className="text-right">Cant.</TableHead>
                    <TableHead className="text-right">Precio cobrado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {productSales.flatMap((s) =>
                    s.items.filter((i) => i.productId === id).map((i) => (
                      <TableRow key={`${s.id}-${i.variantId}`}>
                        <TableCell><Link className="font-medium text-highlight hover:underline" href={`/sales/${s.id}`}>{s.number}</Link></TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(s.date)}</TableCell>
                        <TableCell>{i.variantLabel}</TableCell>
                        <TableCell className="tabular text-right">{i.quantity}</TableCell>
                        <TableCell className="tabular text-right">{formatMoney(i.unitPrice * i.quantity - i.discount)}</TableCell>
                      </TableRow>
                    )),
                  )}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>
      </Tabs>
    </>
  )
}
