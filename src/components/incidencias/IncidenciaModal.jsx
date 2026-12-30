import { useState } from 'react'
import { X, Printer, ImageOff, Trash2, Pencil, FileDown, ExternalLink, Loader2 } from 'lucide-react'
import { generarIncidenciaPdf } from '../../utils/generarIncidenciaPdf'

const IncidenciaModal = ({ incidencia, onClose, onDelete, onEditar, onVerLote }) => {
  const [eliminando, setEliminando] = useState(false)
  const [generandoPdf, setGenerandoPdf] = useState(false)

  const handleDescargarPdf = async () => {
    setGenerandoPdf(true)
    try {
      await generarIncidenciaPdf(incidencia)
    } catch (err) {
      alert(`No se pudo generar el PDF: ${err.message}`)
    } finally {
      setGenerandoPdf(false)
    }
  }

  const fechaFormateada = new Date(incidencia.fecha_reporte).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  const handleImprimir = () => {
    window.print()
  }

  const handleEliminar = async () => {
    const confirmado = window.confirm(
      `¿Seguro que quieres eliminar la incidencia del lote ${incidencia.lote_codigo}? Esta acción no se puede deshacer.`
    )
    if (!confirmado) return

    setEliminando(true)
    await onDelete(incidencia.id)
    setEliminando(false)
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50
                 print:static print:bg-transparent print:p-0 print:block print:z-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto
                   print:max-h-none print:overflow-visible print:border-0 print:rounded-none print:bg-white print:max-w-none"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800 print:hidden">
          <div>
            {onVerLote && incidencia.lote_id ? (
              <button
                onClick={() => onVerLote(incidencia)}
                title="Ver el lote en el tablero"
                className="flex items-center gap-1.5 text-sm font-medium text-sky-400 hover:text-sky-300 hover:underline"
              >
                {incidencia.lote_codigo}
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            ) : (
              <p className="text-sm text-slate-400">{incidencia.lote_codigo}</p>
            )}
            <h2 className="text-xl font-bold text-slate-50">Detalle de incidencia</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="hidden print:block mb-4">
            <h1 className="text-2xl font-bold text-black">Reporte de incidencia</h1>
            <p className="text-sm text-black">{incidencia.lote_codigo}</p>
          </div>

          <p className="text-sm text-slate-400 print:text-black">{fechaFormateada}</p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-1">Reportó</p>
              <p className="text-sm text-slate-50 print:text-black">{incidencia.reportado_por}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-1">Dibujó</p>
              <p className="text-sm text-slate-50 print:text-black">{incidencia.dibujado}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-1">Responsable</p>
              <p className="text-sm text-slate-50 print:text-black">{incidencia.responsable}</p>
            </div>
            {incidencia.tiempo_resolucion_minutos != null && (
              <div>
                <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-1">Tiempo de resolución</p>
                <p className="text-sm text-slate-50 print:text-black">{incidencia.tiempo_resolucion_minutos} minutos</p>
              </div>
            )}
          </div>

          <div>
            <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-1">Descripción</p>
            <p className="text-sm text-slate-300 print:text-black leading-relaxed">{incidencia.descripcion}</p>
          </div>

          <div>
            <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-2">Piezas afectadas</p>
            <div className="flex flex-wrap gap-2">
              {incidencia.piezas_afectadas.map((pieza) => (
                <span
                  key={pieza}
                  className="text-xs font-mono text-slate-300 print:text-black bg-slate-800 print:bg-transparent print:border print:border-black px-2 py-1 rounded"
                >
                  {pieza}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide mb-2">Imágenes adjuntas</p>
            {incidencia.imagenes_urls.length > 0 ? (
              // Dos por fila, también al imprimir; cada imagen dentro de su caja
              <div className="grid grid-cols-2 gap-3 print:gap-2">
                {incidencia.imagenes_urls.map((url) => (
                  <img
                    key={url}
                    src={url}
                    alt={`Evidencia de incidencia en lote ${incidencia.lote_codigo}`}
                    className="box-border w-full max-w-full max-h-64 rounded-lg border border-slate-800 print:border-black object-contain bg-slate-950 print:bg-transparent print:break-inside-avoid"
                  />
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-slate-500 print:text-black text-sm bg-slate-950 print:bg-transparent border border-slate-800 print:border-black rounded-lg px-4 py-6 justify-center">
                <ImageOff className="w-4 h-4" />
                Sin imágenes adjuntas
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-between items-center p-6 pt-0 print:hidden">
          <button
            onClick={handleEliminar}
            disabled={eliminando}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            {eliminando ? 'Eliminando...' : 'Eliminar'}
          </button>

          <div className="flex flex-wrap justify-end gap-2">
            {onEditar && (
              <button
                onClick={() => onEditar(incidencia)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Editar
              </button>
            )}
            <button
              onClick={handleImprimir}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
            <button
              onClick={handleDescargarPdf}
              disabled={generandoPdf}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 rounded-lg transition-colors"
            >
              {generandoPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Descargar PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default IncidenciaModal