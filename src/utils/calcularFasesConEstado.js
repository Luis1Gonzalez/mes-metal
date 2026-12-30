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

export const LANZADO = 'Lanzado a producción'

// Cruza el orden de las fases (tabla fases_produccion) con lo que realmente
// ocurrió (historial), calculando inicio, fin, quién lo cambió y cuánto duró.
// La primera fila es el lanzamiento (la primera entrada del historial; en los
// lotes antiguos es la fase "Pendiente", que ya no es parte del proceso).
export const calcularFasesConEstado = (lote, historial, nombresFases) => {
  const lanzamiento = historial.length
    ? [{
        fase: LANZADO,
        estado: 'completada',
        fechaInicio: historial[0].fecha_cambio,
        fechaFin: null,
        cambiadoPor: historial[0].cambiado?.nombre ?? null,
        duracion: null,
      }]
    : []

  return [...lanzamiento, ...nombresFases.map((fase) => {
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
  })]
}