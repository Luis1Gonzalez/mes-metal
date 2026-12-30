import jsPDF from 'jspdf'

// PDF de una incidencia con sus imágenes (si se pueden cargar)
const MARGEN = 15
const ANCHO = 210 - MARGEN * 2

// Carga la imagen y la convierte a JPEG con un canvas: así vale cualquier
// formato que muestre el navegador (WebP, PNG, JPEG...), no solo los de jsPDF
const cargarImagen = async (url) => {
  const respuesta = await fetch(url)
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)
  const urlLocal = URL.createObjectURL(await respuesta.blob())
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Imagen no válida'))
      el.src = urlLocal
    })
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff' // fondo blanco para imágenes con transparencia
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0)
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height, formato: 'JPEG' }
  } finally {
    URL.revokeObjectURL(urlLocal)
  }
}

const formatearFecha = (fecha) =>
  new Date(fecha).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })

export const construirIncidenciaPdf = async (incidencia, { cargar = cargarImagen } = {}) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  let y = 20

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(15, 23, 42)
  doc.text('Informe de incidencia', MARGEN, y)
  doc.setFontSize(11)
  doc.text(incidencia.lote_codigo, MARGEN + ANCHO, y, { align: 'right' })

  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(formatearFecha(incidencia.fecha_reporte), MARGEN, y)
  y += 4
  doc.setDrawColor(203, 213, 225)
  doc.line(MARGEN, y, MARGEN + ANCHO, y)
  y += 9

  const datos = [
    ['Reportó', incidencia.reportado_por],
    ['Dibujado por', incidencia.dibujado],
    ['Responsable', incidencia.responsable],
    [
      'Resolución',
      incidencia.tiempo_resolucion_minutos != null ? `${incidencia.tiempo_resolucion_minutos} minutos` : 'Pendiente',
    ],
  ]
  datos.forEach(([etiqueta, valor], i) => {
    const x = MARGEN + (i % 2) * (ANCHO / 2)
    if (i % 2 === 0 && i > 0) y += 12
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(etiqueta.toUpperCase(), x, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(15, 23, 42)
    doc.text(String(valor ?? '—'), x, y + 5)
  })
  y += 17

  const seccion = (titulo) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(titulo.toUpperCase(), MARGEN, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(15, 23, 42)
  }

  seccion('Descripción')
  const lineas = doc.splitTextToSize(incidencia.descripcion, ANCHO)
  doc.text(lineas, MARGEN, y)
  y += lineas.length * 5 + 6

  seccion('Piezas afectadas')
  const piezas = incidencia.piezas_afectadas.length ? incidencia.piezas_afectadas.join(', ') : 'Ninguna indicada'
  const lineasPiezas = doc.splitTextToSize(piezas, ANCHO)
  doc.text(lineasPiezas, MARGEN, y)
  y += lineasPiezas.length * 5 + 6

  if (incidencia.imagenes_urls.length > 0) {
    seccion('Imágenes')
    const anchoImagen = (ANCHO - 6) / 2
    const altoMaximo = 85
    // Dos imágenes por fila, en vertical (A4)
    let columna = 0
    let altoFila = 0
    for (const url of incidencia.imagenes_urls) {
      const x = MARGEN + columna * (anchoImagen + 6)
      try {
        const img = await cargar(url)
        const escala = Math.min(anchoImagen / img.width, altoMaximo / img.height)
        const ancho = img.width * escala
        const alto = img.height * escala
        if (columna === 0 && y + alto > 280) {
          doc.addPage()
          y = 20
        }
        doc.addImage(img.dataUrl, img.formato, x, y, ancho, alto)
        altoFila = Math.max(altoFila, alto)
      } catch {
        doc.setFontSize(9)
        doc.setTextColor(148, 163, 184)
        doc.text('(No se pudo cargar esta imagen)', x, y + 5)
        altoFila = Math.max(altoFila, 8)
      }
      columna += 1
      if (columna === 2) {
        y += altoFila + 6
        columna = 0
        altoFila = 0
      }
    }
    y += altoFila
  }

  doc.setFontSize(8)
  doc.setTextColor(148, 163, 184)
  doc.text(`Generado el ${new Date().toLocaleString('es-ES')}`, MARGEN, 287)

  return doc
}

export const generarIncidenciaPdf = async (incidencia) => {
  const doc = await construirIncidenciaPdf(incidencia)
  const fecha = String(incidencia.fecha_reporte).slice(0, 10)
  doc.save(`incidencia_${incidencia.lote_codigo.replace(/[\s/]/g, '_')}_${fecha}.pdf`)
}
