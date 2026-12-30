// Estados visibles del tablero de lotes, filtros y agrupación por estado

// Orden de las secciones del tablero
export const ESTADOS_TABLERO = [
  { valor: 'pendiente', etiqueta: 'Pendiente', seccion: 'Pendientes' },
  { valor: 'programando', etiqueta: 'Programando', seccion: 'Programando' },
  { valor: 'programado', etiqueta: 'Programado', seccion: 'Programados' },
  { valor: 'produccion', etiqueta: 'En producción', seccion: 'En producción' },
  { valor: 'almacen', etiqueta: 'En almacén', seccion: 'En almacén' },
  { valor: 'finalizada', etiqueta: 'Entregada', seccion: 'Entregadas' },
]

// Estado visible de un lote. "programado" en la BD se reparte en: esperando en
// la estantería (programado), en producción, o ya en Almacén o después.
export const estadoVisibleLote = (lote, nombresFases) => {
  if (lote.estado !== 'programado') return lote.estado
  if (!lote.fase_actual) return 'programado'
  const indiceAlmacen = nombresFases.indexOf('Almacén')
  return indiceAlmacen !== -1 && nombresFases.indexOf(lote.fase_actual) >= indiceAlmacen ? 'almacen' : 'produccion'
}

export const filtrarLotes = (lotes, { texto, estado, fase }, nombresFases) => {
  const busqueda = texto.trim().toLowerCase()
  return lotes.filter(
    (l) =>
      (!busqueda || l.codigo.toLowerCase().includes(busqueda)) &&
      (!estado || estadoVisibleLote(l, nombresFases) === estado) &&
      (!fase || (l.fase_actual === fase && l.estado !== 'finalizada'))
  )
}

// Lotes repartidos por sección, en el orden del tablero (solo las que tienen lotes)
export const agruparPorEstado = (lotes, nombresFases) =>
  ESTADOS_TABLERO.map((e) => ({ ...e, lotes: lotes.filter((l) => estadoVisibleLote(l, nombresFases) === e.valor) })).filter(
    (g) => g.lotes.length > 0
  )

export const FILTROS_VACIOS = { texto: '', estado: '', fase: '' }
