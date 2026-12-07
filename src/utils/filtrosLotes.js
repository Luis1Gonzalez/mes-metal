// Filtros del tablero de lotes (por texto, estado y fase)

export const ESTADOS_FILTRO = [
  { valor: 'pendiente', etiqueta: 'Pendiente' },
  { valor: 'programando', etiqueta: 'Programando' },
  { valor: 'estanteria', etiqueta: 'En estantería' },
  { valor: 'produccion', etiqueta: 'En producción' },
  { valor: 'finalizada', etiqueta: 'Entregada' },
]

const estadoDeLote = (lote) => {
  if (lote.estado === 'programado') return lote.fase_actual ? 'produccion' : 'estanteria'
  return lote.estado
}

export const filtrarLotes = (lotes, { texto, estado, fase }) => {
  const busqueda = texto.trim().toLowerCase()
  return lotes.filter(
    (l) =>
      (!busqueda || l.codigo.toLowerCase().includes(busqueda)) &&
      (!estado || estadoDeLote(l) === estado) &&
      (!fase || (l.fase_actual === fase && l.estado !== 'finalizada'))
  )
}

export const FILTROS_VACIOS = { texto: '', estado: '', fase: '' }
