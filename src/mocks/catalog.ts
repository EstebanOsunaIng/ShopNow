import type { Category, GarmentGlyph, Product, Variant } from "@/types/domain"
import { daysAgo } from "@/lib/demo-clock"
import { createRandom } from "@/lib/random"
import { DEMO_STORE_ID } from "./ids"

const storeId = DEMO_STORE_ID

export const categories: Category[] = [
  { id: "cat_blusas", storeId, name: "Blusas y camisas", slug: "blusas", description: "Blusas, camisas y camisetas de fibras naturales." },
  { id: "cat_vestidos", storeId, name: "Vestidos", slug: "vestidos", description: "Vestidos midi, camiseros y de punto para todo el día." },
  { id: "cat_pantalones", storeId, name: "Pantalones y jeans", slug: "pantalones", description: "Jeans, pantalones sastre y cargo." },
  { id: "cat_chaquetas", storeId, name: "Chaquetas y abrigos", slug: "chaquetas", description: "Blazers, chaquetas de denim, gabardinas y cárdigans." },
  { id: "cat_accesorios", storeId, name: "Accesorios", slug: "accesorios", description: "Bolsos, cinturones, pañoletas y sombreros." },
]

export const COLORS = {
  "Blanco hueso": "#EDE6DA",
  Arena: "#CDB89A",
  "Azul cielo": "#A9C3DE",
  Blanco: "#F4F4F2",
  Champaña: "#D9C3A0",
  Negro: "#232323",
  Oliva: "#6B6F4B",
  Terracota: "#B5543A",
  Marfil: "#EFE8D8",
  "Azul pizarra": "#5C6F86",
  Índigo: "#2E3A5C",
  Camel: "#B08858",
  "Azul claro": "#8FA9C6",
  "Gris perla": "#C9C6C0",
} as const

export type ColorName = keyof typeof COLORS

const APPAREL = ["S", "M", "L"]
const APPAREL_XL = ["S", "M", "L", "XL"]
const APPAREL_XS = ["XS", "S", "M", "L"]
const JEANS = ["6", "8", "10", "12"]
const ONE_SIZE = ["Única"]

interface ProductSeed {
  id: string
  name: string
  description: string
  categoryId: string
  code: string
  price: number
  cost: number
  glyph: GarmentGlyph
  colors: ColorName[]
  sizes: string[]
  featured?: boolean
  inactive?: boolean
  createdDaysAgo: number
}

const seeds: ProductSeed[] = [
  { id: "prd_01", name: "Blusa Lino Aurora", code: "BLU-001", categoryId: "cat_blusas", price: 129900, cost: 52000, glyph: "shirt", colors: ["Blanco hueso", "Arena"], sizes: APPAREL, featured: true, createdDaysAgo: 120,
    description: "Blusa de lino lavado con cuello redondo y mangas tres cuartos. Fresca, de caída suave y fácil de combinar." },
  { id: "prd_02", name: "Camisa Oxford Clásica", code: "BLU-002", categoryId: "cat_blusas", price: 119900, cost: 48000, glyph: "shirt", colors: ["Azul cielo", "Blanco"], sizes: APPAREL_XL, createdDaysAgo: 110,
    description: "Camisa oxford 100 % algodón de corte relajado, con botones de nácar y bolsillo frontal." },
  { id: "prd_03", name: "Blusa Satín Noa", code: "BLU-003", categoryId: "cat_blusas", price: 139900, cost: 56000, glyph: "shirt", colors: ["Champaña", "Negro"], sizes: ["XS", "S", "M"], createdDaysAgo: 75,
    description: "Blusa de satín con brillo sutil y escote en V. Ideal para ocasiones especiales o para la oficina." },
  { id: "prd_04", name: "Camiseta Algodón Pima", code: "BLU-004", categoryId: "cat_blusas", price: 59900, cost: 21000, glyph: "shirt", colors: ["Negro", "Blanco", "Oliva"], sizes: APPAREL_XL, featured: true, createdDaysAgo: 150,
    description: "Camiseta básica en algodón pima peruano, de tacto suave y gran durabilidad." },
  { id: "prd_05", name: "Vestido Midi Valeria", code: "VES-001", categoryId: "cat_vestidos", price: 219900, cost: 88000, glyph: "dress", colors: ["Terracota", "Negro"], sizes: APPAREL, featured: true, createdDaysAgo: 60,
    description: "Vestido midi con escote cruzado y cinturón a tono. Tela fluida que estiliza la silueta." },
  { id: "prd_06", name: "Vestido Camisero Lía", code: "VES-002", categoryId: "cat_vestidos", price: 189900, cost: 76000, glyph: "dress", colors: ["Oliva", "Arena"], sizes: APPAREL, createdDaysAgo: 90,
    description: "Vestido camisero de algodón con botones al frente y bolsillos laterales." },
  { id: "prd_07", name: "Vestido Punto Marfil", code: "VES-003", categoryId: "cat_vestidos", price: 199900, cost: 80000, glyph: "dress", colors: ["Marfil"], sizes: APPAREL_XS, createdDaysAgo: 40,
    description: "Vestido de punto acanalado, ajustado al cuerpo, con largo a la rodilla." },
  { id: "prd_08", name: "Vestido Lino Brisa", code: "VES-004", categoryId: "cat_vestidos", price: 179900, cost: 70000, glyph: "dress", colors: ["Azul pizarra", "Blanco hueso"], sizes: APPAREL, createdDaysAgo: 30,
    description: "Vestido de lino con tiras ajustables y espalda descubierta. Pensado para clima cálido." },
  { id: "prd_09", name: "Jean Mom Fit Índigo", code: "PAN-001", categoryId: "cat_pantalones", price: 169900, cost: 64000, glyph: "pants", colors: ["Índigo"], sizes: JEANS, featured: true, createdDaysAgo: 140,
    description: "Jean de tiro alto y pierna recta relajada en denim rígido de algodón." },
  { id: "prd_10", name: "Pantalón Sastre Ana", code: "PAN-002", categoryId: "cat_pantalones", price: 159900, cost: 60000, glyph: "pants", colors: ["Negro", "Camel"], sizes: JEANS, createdDaysAgo: 100,
    description: "Pantalón sastre de pierna amplia con pinzas y pretina alta." },
  { id: "prd_11", name: "Jean Wide Leg Claro", code: "PAN-003", categoryId: "cat_pantalones", price: 179900, cost: 68000, glyph: "pants", colors: ["Azul claro"], sizes: [...JEANS, "14"], createdDaysAgo: 55,
    description: "Jean de bota ancha en lavado claro, con cinco bolsillos y largo completo." },
  { id: "prd_12", name: "Pantalón Cargo Sofía", code: "PAN-004", categoryId: "cat_pantalones", price: 149900, cost: 57000, glyph: "pants", colors: ["Oliva", "Arena"], sizes: APPAREL, createdDaysAgo: 25,
    description: "Pantalón cargo en dril liviano con bolsillos laterales y ajuste en tobillo." },
  { id: "prd_13", name: "Blazer Estructurado Inés", code: "CHA-001", categoryId: "cat_chaquetas", price: 289900, cost: 118000, glyph: "jacket", colors: ["Negro", "Camel"], sizes: APPAREL, featured: true, createdDaysAgo: 80,
    description: "Blazer de corte recto con hombros estructurados y forro interior." },
  { id: "prd_14", name: "Chaqueta Denim Clásica", code: "CHA-002", categoryId: "cat_chaquetas", price: 229900, cost: 92000, glyph: "jacket", colors: ["Índigo"], sizes: APPAREL_XL, createdDaysAgo: 130,
    description: "Chaqueta de jean con botones metálicos y bolsillos de parche." },
  { id: "prd_15", name: "Gabardina Trench Elena", code: "CHA-003", categoryId: "cat_chaquetas", price: 349900, cost: 142000, glyph: "jacket", colors: ["Camel"], sizes: APPAREL, createdDaysAgo: 20,
    description: "Gabardina cruzada con cinturón, en gabardina de algodón repelente al agua." },
  { id: "prd_16", name: "Cárdigan Tejido Mila", code: "CHA-004", categoryId: "cat_chaquetas", price: 159900, cost: 61000, glyph: "jacket", colors: ["Gris perla", "Terracota"], sizes: APPAREL, inactive: true, createdDaysAgo: 200,
    description: "Cárdigan de punto grueso con botones forrados. Temporada anterior." },
  { id: "prd_17", name: "Bolso Tote Cuero Luna", code: "ACC-001", categoryId: "cat_accesorios", price: 199900, cost: 80000, glyph: "bag", colors: ["Camel", "Negro"], sizes: ONE_SIZE, featured: true, createdDaysAgo: 95,
    description: "Bolso tote en cuero curtido vegetal, con bolsillo interior y cierre magnético." },
  { id: "prd_18", name: "Cinturón Cuero Trenzado", code: "ACC-002", categoryId: "cat_accesorios", price: 69900, cost: 24000, glyph: "accessory", colors: ["Camel", "Negro"], sizes: ONE_SIZE, createdDaysAgo: 160,
    description: "Cinturón trenzado a mano con hebilla en metal envejecido." },
  { id: "prd_19", name: "Pañoleta Seda Estampada", code: "ACC-003", categoryId: "cat_accesorios", price: 79900, cost: 28000, glyph: "accessory", colors: ["Terracota", "Azul pizarra"], sizes: ONE_SIZE, createdDaysAgo: 45,
    description: "Pañoleta cuadrada de seda con estampado geométrico. Úsala en el cuello, el cabello o el bolso." },
  { id: "prd_20", name: "Sombrero Fedora Lana", code: "ACC-004", categoryId: "cat_accesorios", price: 109900, cost: 42000, glyph: "hat", colors: ["Camel", "Negro"], sizes: ONE_SIZE, createdDaysAgo: 70,
    description: "Sombrero fedora en fieltro de lana con cinta de grosgrain." },
]

/** Builds a valid EAN-13 using the fictitious company prefix 7709990. */
export function buildBarcode(serial: number): string {
  const base = `7709990${String(serial).padStart(5, "0")}`
  const sum = base
    .split("")
    .reduce((acc, digit, index) => acc + Number(digit) * (index % 2 === 0 ? 1 : 3), 0)
  const check = (10 - (sum % 10)) % 10
  return `${base}${check}`
}

function colorCode(color: string): string {
  return color
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "")
    .slice(0, 3)
    .toUpperCase()
}

const rnd = createRandom(20261216)

export const products: Product[] = seeds.map((seed) => ({
  id: seed.id,
  storeId,
  name: seed.name,
  description: seed.description,
  categoryId: seed.categoryId,
  sku: `CO-${seed.code}`,
  price: seed.price,
  cost: seed.cost,
  status: seed.inactive ? "inactive" : "active",
  glyph: seed.glyph,
  featured: Boolean(seed.featured),
  images: [
    ...seed.colors.map((color, index) => ({ id: `${seed.id}_img_${index + 1}`, tone: COLORS[color], label: color })),
    { id: `${seed.id}_img_detail`, tone: COLORS[seed.colors[0]], label: "Detalle" },
  ],
  createdAt: daysAgo(seed.createdDaysAgo, 10),
  updatedAt: daysAgo(Math.max(1, Math.floor(seed.createdDaysAgo / 4)), 15),
}))

let serial = 100
export const variants: Variant[] = seeds.flatMap((seed) =>
  seed.colors.flatMap((color) =>
    seed.sizes.map((size) => {
      serial += 1
      const roll = rnd.next()
      // Mostly healthy stock, with a deliberate share of low and out-of-stock variants
      const stock = roll < 0.08 ? 0 : roll < 0.2 ? rnd.int(1, 2) : rnd.int(4, 18)
      return {
        id: `var_${seed.id.slice(4)}_${colorCode(color)}_${size}`,
        storeId,
        productId: seed.id,
        size,
        color,
        colorHex: COLORS[color],
        sku: `CO-${seed.code}-${colorCode(color)}-${size === "Única" ? "U" : size}`,
        barcode: buildBarcode(serial),
        stock,
        minStock: seed.sizes === ONE_SIZE ? 2 : 3,
      }
    }),
  ),
)
