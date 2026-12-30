import jsPDF from 'jspdf'
import { semanaISO } from './fechas'
import { calcularDuracion } from './calcularFasesConEstado'

// Informe de producción: todos los lotes en producción agrupados por fase.
//   lotes          filas con: codigo, fase_actual, prioridad, programador_nombre, desde (entrada en la fase)
//   catalogoFases  { fases, nombreVisible, colorFase } de useFases()
//   fechaDatos     momento en que se leyeron los datos

const MARGEN = 15
const ANCHO = 210 - MARGEN * 2
const ALTO_PAGINA = 297
const LIMITE_INFERIOR = ALTO_PAGINA - 20

// x relativo al margen; la última columna (orden en la cola) va alineada a la derecha
const COLUMNAS = [
  { titulo: 'Código', x: 0 },
  { titulo: 'Programó', x: 46 },
  { titulo: 'En la fase desde', x: 94 },
  { titulo: 'Tiempo en fase', x: 134 },
  { titulo: 'Orden', x: ANCHO - 4, derecha: true },
]

const hexARgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const formatearFechaHora = (fecha) =>
  new Date(fecha).toLocaleString('es-ES', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

export const construirInformeProduccion = (lotes, catalogoFases, fechaDatos = new Date()) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { semana, anio } = semanaISO(fechaDatos)
  let y = 18

  const nuevaPaginaSiHaceFalta = (alto) => {
    if (y + alto > LIMITE_INFERIOR) {
      doc.addPage()
      y = 18
      return true
    }
    return false
  }

  // Cabecera
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(15, 23, 42)
  doc.text('Informe de producción', MARGEN, y)

  doc.setFontSize(11)
  doc.text(`Semana ${semana} · ${anio}`, MARGEN + ANCHO, y, { align: 'right' })

  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(`Datos a ${formatearFechaHora(fechaDatos)} · ${lotes.length} lotes en producción`, MARGEN, y)

  y += 4
  doc.setDrawColor(203, 213, 225)
  doc.line(MARGEN, y, MARGEN + ANCHO, y)
  y += 8

  // Orden de cada lote en la cola de producción (1 = el más prioritario)
  const orden = new Map([...lotes].sort((a, b) => a.prioridad - b.prioridad).map((l, i) => [l, i + 1]))

  // Resumen por fase. Los lotes antiguos que siguen en "Lanzado a producción"
  // (fase fuera del proceso) van en su propio grupo, al principio.
  const delProceso = new Set(catalogoFases.fases.map((f) => f.nombre))
  const antiguas = [...new Set(lotes.map((l) => l.fase_actual).filter((f) => !delProceso.has(f)))]
  const listaFases = [...antiguas.map((nombre) => ({ nombre })), ...catalogoFases.fases]
  const porFase = new Map(listaFases.map((f) => [f.nombre, []]))
  lotes.forEach((l) => porFase.get(l.fase_actual)?.push(l))

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(15, 23, 42)
  doc.text('Resumen', MARGEN, y)
  y += 6

  doc.setFontSize(9)
  const anchoResumen = ANCHO / 3
  listaFases.forEach((f, i) => {
    const col = i % 3
    if (col === 0 && i > 0) y += 6
    const x = MARGEN + col * anchoResumen
    doc.setFillColor(...hexARgb(catalogoFases.colorFase(f.nombre)))
    doc.rect(x, y - 3, 3, 3, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(51, 65, 85)
    doc.text(catalogoFases.nombreVisible(f.nombre), x + 5, y)
    doc.setFont('helvetica', 'bold')
    doc.text(String(porFase.get(f.nombre).length), x + anchoResumen - 8, y, { align: 'right' })
  })
  y += 12

  // Detalle por fase (solo las que tienen lotes)
  const conLotes = listaFases.filter((f) => porFase.get(f.nombre).length > 0)

  if (conLotes.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setTextColor(100, 116, 139)
    doc.text('No hay lotes en producción en este momento.', MARGEN, y)
  }

  conLotes.forEach((f) => {
    const lotesFase = [...porFase.get(f.nombre)].sort((a, b) => a.prioridad - b.prioridad)

    // Que la cabecera de la fase no quede sola al final de una página
    nuevaPaginaSiHaceFalta(8 + 6 + 6)

    doc.setFillColor(...hexARgb(catalogoFases.colorFase(f.nombre)))
    doc.roundedRect(MARGEN, y - 5, ANCHO, 7, 1, 1, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(255, 255, 255)
    doc.text(catalogoFases.nombreVisible(f.nombre), MARGEN + 2, y)
    doc.text(`${lotesFase.length} ${lotesFase.length === 1 ? 'lote' : 'lotes'}`, MARGEN + ANCHO - 2, y, { align: 'right' })
    y += 7

    const cabeceraTabla = () => {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(100, 116, 139)
      COLUMNAS.forEach((c) => doc.text(c.titulo, MARGEN + 2 + c.x, y, c.derecha ? { align: 'right' } : undefined))
      y += 5
    }
    cabeceraTabla()

    // Al saltar de página en mitad de una fase, se repite su nombre
    const continuacion = () => {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...hexARgb(catalogoFases.colorFase(f.nombre)))
      doc.text(`${catalogoFases.nombreVisible(f.nombre)} (continuación)`, MARGEN, y)
      y += 6
      cabeceraTabla()
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    lotesFase.forEach((l, i) => {
      if (nuevaPaginaSiHaceFalta(6)) continuacion()
      if (i % 2 === 0) {
        doc.setFillColor(241, 245, 249)
        doc.rect(MARGEN, y - 4, ANCHO, 6, 'F')
      }
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(15, 23, 42)
      const valores = [
        l.codigo,
        l.programador_nombre ?? '—',
        l.desde ? formatearFechaHora(l.desde) : '—',
        l.desde ? calcularDuracion(l.desde, fechaDatos) : '—',
        `${orden.get(l)}.º`,
      ]
      valores.forEach((v, j) => {
        const c = COLUMNAS[j]
        doc.text(v, MARGEN + 2 + c.x, y, c.derecha ? { align: 'right' } : { maxWidth: COLUMNAS[j + 1].x - c.x - 3 })
      })
      y += 6
    })
    y += 6
  })

  // Pie con número de página
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184)
    doc.text(`Informe de producción · semana ${semana} · ${formatearFechaHora(fechaDatos)}`, MARGEN, ALTO_PAGINA - 10)
    doc.text(`Página ${p} de ${paginas}`, MARGEN + ANCHO, ALTO_PAGINA - 10, { align: 'right' })
  }

  return doc
}

export const nombreArchivoInformeProduccion = (fechaDatos = new Date()) => {
  const { semana, anio } = semanaISO(fechaDatos)
  return `informe_produccion_${anio}-S${String(semana).padStart(2, '0')}.pdf`
}

export const generarInformeProduccionPdf = (lotes, catalogoFases, fechaDatos = new Date()) => {
  construirInformeProduccion(lotes, catalogoFases, fechaDatos).save(nombreArchivoInformeProduccion(fechaDatos))
}
