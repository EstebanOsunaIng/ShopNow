import { DomainError } from "@/lib/errors"
import { parseIntakeSheet, TEMPLATE_EXAMPLES, TEMPLATE_HEADER, type CellValue, type ParsedSheet } from "../domain/garment-intake"

/**
 * Excel input/output for the bulk garment upload. The libraries are loaded on
 * demand so they only weigh on the page when someone actually uses Excel.
 */

const INSTRUCTIONS = [
  "Cómo llenar la plantilla",
  "",
  "1. Una fila por prenda. Escribe el nombre en \"Nombre prenda\".",
  "2. En cada columna de talla (XS, S, M, L, XL) escribe cuántas unidades entran. Deja vacío o 0 si no hay de esa talla.",
  "3. ¿Usas otras tallas (6, 8, 10, Única…)? Cambia o agrega columnas con el nombre de la talla.",
  "4. En \"Imagen\" escribe el nombre del archivo de la foto, por ejemplo camisa-lino-azul.jpg. No pegues la foto dentro del Excel.",
  "   Al subir el Excel, selecciona también todas las fotos: el sistema las relaciona por el nombre del archivo.",
  "   Si dejas \"Imagen\" vacía, se busca una foto con el mismo nombre de la prenda (camisa-de-lino-azul.jpg).",
  "5. \"Precio\" y \"Categoría\" son opcionales. Sin precio la prenda queda inactiva hasta que se lo pongas en Productos.",
  "6. Si el nombre ya existe en tu inventario, las unidades se suman a esa prenda en lugar de crear una nueva.",
  "",
  "Borra las filas de ejemplo antes de subir el archivo.",
]

export async function downloadIntakeTemplate(): Promise<void> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser")
  const header = TEMPLATE_HEADER.map((value) => ({ value, fontWeight: "bold" as const, backgroundColor: "#EDE6DB" }))
  await writeXlsxFile([
    {
      sheet: "Prendas",
      data: [header, ...TEMPLATE_EXAMPLES],
      columns: [{ width: 26 }, { width: 32 }, { width: 6 }, { width: 6 }, { width: 6 }, { width: 6 }, { width: 6 }, { width: 12 }, { width: 16 }],
    },
    { sheet: "Instrucciones", data: INSTRUCTIONS.map((line) => [line]), columns: [{ width: 120 }] },
  ]).toFile("plantilla-ingreso-prendas.xlsx")
}

/** Reads the first sheet of an .xlsx file and interprets it. */
export async function readIntakeFile(file: File): Promise<ParsedSheet> {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new DomainError("Sube un archivo de Excel .xlsx. Si tienes un .xls o .csv, ábrelo en Excel y guárdalo como \"Libro de Excel (.xlsx)\".")
  }
  const { readSheet } = await import("read-excel-file/browser")
  let data: CellValue[][]
  try {
    data = (await readSheet(file)) as CellValue[][]
  } catch {
    throw new DomainError("No pudimos leer el archivo. Verifica que sea un Excel .xlsx válido y que no esté protegido con contraseña.")
  }
  return parseIntakeSheet(data)
}
