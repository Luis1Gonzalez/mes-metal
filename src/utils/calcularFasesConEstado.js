import { FASES_PRODUCCION } from '../config/fasesProduccion'

export const calcularDuracion = (inicio, fin) => {
  if (!fin) return null
  const ms = new Date(fin) - new Date(inicio)
  const minutos = Math.floor(ms / 60000)
  const horas = Math.floor(minutos / 60)
  const dias = Math.floor(horas / 24)

  if (dias > 0) return `${dias}d ${horas % 24}h`
  if (horas > 0) return `${horas}h ${minutos % 60}min`
  return `${minutos}min`
}

// Cruza el orden fijo de fases con lo que realmente ocurrió (historial),
// calculando inicio, fin, quién lo cambió y cuánto duró cada una.
export const calcularFasesConEstado = (lote, historial) => {
  return FASES_PRODUCCION.map((fase) => {
    const indiceEntrada = historial.findIndex((h) => h.fase === fase)

    if (indiceEntrada === -1) {
      return { fase, estado: 'pendiente', fechaInicio: null, fechaFin: null, cambiadoPor: null, duracion: null }
    }

    const entrada = historial[indiceEntrada]
    const siguienteEntrada = historial[indiceEntrada + 1]

    let fechaFin = siguienteEntrada ? siguienteEntrada.fecha_cambio : null

    if (!fechaFin && lote.estado === 'finalizada' && indiceEntrada === historial.length - 1) {
      fechaFin = lote.fecha_completado
    }

    return {
      fase,
      estado: fechaFin ? 'completada' : 'actual',
      fechaInicio: entrada.fecha_cambio,
      fechaFin,
      cambiadoPor: entrada.cambiado?.nombre ?? null,
      duracion: calcularDuracion(entrada.fecha_cambio, fechaFin),
    }
  })
}