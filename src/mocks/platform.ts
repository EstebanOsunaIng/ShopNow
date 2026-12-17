import type { Plan, PlatformAuditEvent, Store, Subscription } from "@/types/domain"
import { daysAgo } from "@/lib/demo-clock"
import { DEMO_STORE_ID } from "./ids"

export const plans: Plan[] = [
  {
    id: "basic",
    name: "Básico",
    priceMonthly: 89000,
    description: "Para tiendas que empiezan a vender en línea.",
    limits: { users: 2, products: 300, storageGb: 2 },
    features: ["Catálogo virtual", "Punto de venta", "Inventario por variante", "1 caja"],
  },
  {
    id: "growth",
    name: "Crecimiento",
    priceMonthly: 169000,
    description: "Para boutiques con equipo de ventas y pedidos frecuentes.",
    limits: { users: 5, products: 2000, storageGb: 10 },
    features: ["Todo lo del plan Básico", "Compras y proveedores", "Reportes avanzados", "3 cajas"],
  },
  {
    id: "pro",
    name: "Profesional",
    priceMonthly: 289000,
    description: "Para marcas con alto volumen y varias personas operando.",
    limits: { users: 15, products: 10000, storageGb: 50 },
    features: ["Todo lo del plan Crecimiento", "Roles personalizados", "Soporte prioritario", "Cajas ilimitadas"],
  },
]

export const platformStores: Store[] = [
  {
    id: DEMO_STORE_ID,
    name: "Casa Olivo",
    slug: "casa-olivo",
    tagline: "Prendas atemporales en fibras naturales",
    description:
      "Boutique de moda femenina en Medellín. Diseñamos piezas atemporales en lino, algodón y cuero, confeccionadas en talleres locales.",
    city: "Medellín",
    address: "Cra. 37 #8A-20, El Poblado (ficticia)",
    phone: "604 555 0142",
    email: "hola@casaolivo.example",
    whatsapp: "300 555 0142",
    ownerName: "Mariana Ríos",
    taxId: "901.555.014-2",
    currency: "COP",
    status: "active",
    planId: "pro",
    createdAt: daysAgo(240),
    brandColor: "#4B5A3A",
    metrics: { monthlyGMV: 0, orders30d: 0, activeProducts: 0, users: 3 },
  },
  {
    id: "store_urbano_denim",
    name: "Urbano Denim",
    slug: "urbano-denim",
    tagline: "Denim hecho en Colombia",
    description: "Marca de jeans y chaquetas de denim con tienda física en Bogotá.",
    city: "Bogotá",
    address: "Cl. 85 #14-30 (ficticia)",
    phone: "601 555 0188",
    email: "contacto@urbanodenim.example",
    whatsapp: "310 555 0188",
    ownerName: "Andrés Calle",
    taxId: "901.555.018-8",
    currency: "COP",
    status: "active",
    planId: "growth",
    createdAt: daysAgo(180),
    brandColor: "#2E3A5C",
    metrics: { monthlyGMV: 38450000, orders30d: 212, activeProducts: 146, users: 4 },
  },
  {
    id: "store_mar_de_lino",
    name: "Mar de Lino",
    slug: "mar-de-lino",
    tagline: "Moda resort para clima cálido",
    description: "Ropa de playa y resort en lino. Tienda en el centro histórico de Cartagena.",
    city: "Cartagena",
    address: "Cl. de la Factoría #36-12 (ficticia)",
    phone: "605 555 0120",
    email: "ventas@mardelino.example",
    whatsapp: "315 555 0120",
    ownerName: "Laura Mendoza",
    taxId: "901.555.012-0",
    currency: "COP",
    status: "trial",
    planId: "basic",
    createdAt: daysAgo(9),
    brandColor: "#3F7C85",
    metrics: { monthlyGMV: 2150000, orders30d: 14, activeProducts: 38, users: 1 },
  },
  {
    id: "store_kora_kids",
    name: "Kora Kids",
    slug: "kora-kids",
    tagline: "Ropa infantil de algodón orgánico",
    description: "Ropa para bebés y niños hasta 8 años.",
    city: "Cali",
    address: "Av. 6N #23-41 (ficticia)",
    phone: "602 555 0177",
    email: "hola@korakids.example",
    whatsapp: "318 555 0177",
    ownerName: "Paula Gómez",
    taxId: "901.555.017-7",
    currency: "COP",
    status: "active",
    planId: "growth",
    createdAt: daysAgo(130),
    brandColor: "#C07A4F",
    metrics: { monthlyGMV: 17890000, orders30d: 96, activeProducts: 212, users: 3 },
  },
  {
    id: "store_tejidos_sur",
    name: "Tejidos del Sur",
    slug: "tejidos-del-sur",
    tagline: "Tejidos artesanales",
    description: "Ruanas, chales y tejidos hechos a mano en Nariño.",
    city: "Pasto",
    address: "Cra. 25 #17-60 (ficticia)",
    phone: "602 555 0133",
    email: "info@tejidosdelsur.example",
    whatsapp: "312 555 0133",
    ownerName: "Jorge Erazo",
    taxId: "901.555.013-3",
    currency: "COP",
    status: "suspended",
    planId: "basic",
    createdAt: daysAgo(300),
    brandColor: "#7A4E3B",
    metrics: { monthlyGMV: 0, orders30d: 0, activeProducts: 64, users: 2 },
  },
]

export const subscriptions: Subscription[] = [
  {
    id: "sub_01", storeId: DEMO_STORE_ID, planId: "pro", status: "active", startedAt: daysAgo(240), currentPeriodEnd: daysAgo(-14), amount: 289000,
    events: [
      { date: daysAgo(240), description: "Alta en plan Crecimiento" },
      { date: daysAgo(120), description: "Cambio a plan Profesional" },
      { date: daysAgo(16), description: "Pago mensual registrado" },
    ],
  },
  {
    id: "sub_02", storeId: "store_urbano_denim", planId: "growth", status: "active", startedAt: daysAgo(180), currentPeriodEnd: daysAgo(-6), amount: 169000,
    events: [
      { date: daysAgo(180), description: "Alta en plan Crecimiento" },
      { date: daysAgo(24), description: "Pago mensual registrado" },
    ],
  },
  {
    id: "sub_03", storeId: "store_mar_de_lino", planId: "basic", status: "trialing", startedAt: daysAgo(9), currentPeriodEnd: daysAgo(-5), amount: 0,
    events: [{ date: daysAgo(9), description: "Inicio de periodo de prueba de 14 días" }],
  },
  {
    id: "sub_04", storeId: "store_kora_kids", planId: "growth", status: "past_due", startedAt: daysAgo(130), currentPeriodEnd: daysAgo(3), amount: 169000,
    events: [
      { date: daysAgo(130), description: "Alta en plan Crecimiento" },
      { date: daysAgo(3), description: "Cobro rechazado; se notificó a la tienda" },
    ],
  },
  {
    id: "sub_05", storeId: "store_tejidos_sur", planId: "basic", status: "canceled", startedAt: daysAgo(300), currentPeriodEnd: daysAgo(40), amount: 89000,
    events: [
      { date: daysAgo(300), description: "Alta en plan Básico" },
      { date: daysAgo(55), description: "Pago vencido" },
      { date: daysAgo(40), description: "Tienda suspendida por falta de pago" },
    ],
  },
]

export const PLATFORM_ACTOR = "Equipo de soporte ShopNow"

export const platformAudit: PlatformAuditEvent[] = [
  { id: "aud_01", storeId: "store_tejidos_sur", date: daysAgo(38, 10, 15), actor: PLATFORM_ACTOR, action: "store_suspended", reason: "Suscripción cancelada tras 3 intentos de cobro fallidos." },
  { id: "aud_02", storeId: "store_kora_kids", date: daysAgo(2, 9, 40), actor: PLATFORM_ACTOR, action: "support_access_requested", reason: "La propietaria pidió ayuda para configurar variantes por talla infantil." },
]
