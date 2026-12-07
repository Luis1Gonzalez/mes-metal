import jsPDF from 'jspdf'
import { supabase } from '../lib/supabaseClient'
import { calcularFasesConEstado } from './calcularFasesConEstado'

const formatFechaHora = (fecha) => {
  if (!fecha) return '—'
  return new Date(fecha).toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// catalogoFases: { nombres, nombreVisible } de useFases()
export const generarInformeLotePdf = async (lote, catalogoFases) => {
  const { data: historial, error } = await supabase
    .from('lote_fases_historial')
    .select('fase, fecha_cambio, cambiado:profiles!cambiado_por(nombre)')
    .eq('lote_id', lote.id)
    .order('fecha_cambio', { ascending: true })

  if (error) throw error

  const fases = calcularFasesConEstado(lote, historial ?? [], catalogoFases.nombres)

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  doc.setFontSize(16)
  doc.text('INFORME DE LOTE', 105, 18, { align: 'center' })

  doc.setFontSize(11)
  doc.text(`Lote: ${lote.codigo}`, 15, 30)
  doc.text(`Creó: ${lote.creador_nombre}`, 15, 37)
  doc.text(`Programó: ${lote.programador_nombre ?? '—'}`, 15, 44)
  doc.text(`Estado final: ${lote.estado === 'finalizada' ? 'Entregada' : lote.estado}`, 15, 51)

  let y = 65
  doc.setFontSize(12)
  doc.text('Historial de fases', 15, y)
  y += 8

  doc.setFontSize(9)

  const fasesAlcanzadas = fases.filter((f) => f.estado !== 'pendiente')

  if (fasesAlcanzadas.length === 0) {
    doc.text('El lote no llegó a entrar en producción.', 15, y)
  } else {
    fasesAlcanzadas.forEach((f) => {
      doc.text(catalogoFases.nombreVisible(f.fase), 15, y)
      doc.text(`Inicio: ${formatFechaHora(f.fechaInicio)}`, 50, y)
      doc.text(`Fin: ${formatFechaHora(f.fechaFin)}`, 105, y)
      doc.text(`${f.cambiadoPor ?? '—'}${f.duracion ? ' · ' + f.duracion : ''}`, 150, y)

      y += 7

      if (y > 280) {
        doc.addPage()
        y = 20
      }
    })
  }

  const nombreArchivo = `informe_${lote.codigo.replace(/\//g, '-')}.pdf`
  doc.save(nombreArchivo)
}