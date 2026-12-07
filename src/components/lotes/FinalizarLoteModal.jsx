import { useState } from 'react'
import { X, FileText } from 'lucide-react'

const TOTAL_PUESTOS = 27

const FinalizarLoteModal = ({ lote, puestosOcupados, onClose, onConfirmar }) => {
  const puestosDisponibles = Array.from({ length: TOTAL_PUESTOS }, (_, i) => i + 1)
    .filter((numero) => !puestosOcupados.includes(numero))

  const [puesto, setPuesto] = useState(puestosDisponibles[0] ?? '')
  const [archivoEscaneo, setArchivoEscaneo] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!puesto) {
      setError('No hay puestos disponibles en la estantería en este momento.')
      return
    }

    if (!archivoEscaneo) {
      setError('Debes adjuntar el PDF escaneado de la documentación.')
      return
    }

    setGuardando(true)
    await onConfirmar({ puesto: Number(puesto), archivoEscaneo })
    setGuardando(false)
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-lg font-bold text-slate-50">Finalizar lote {lote.codigo}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Puesto en la estantería
            </label>
            <select
              required
              disabled={puestosDisponibles.length === 0}
              value={puesto}
              onChange={(e) => setPuesto(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600 disabled:opacity-50"
            >
              {puestosDisponibles.length === 0 ? (
                <option value="">No hay puestos disponibles</option>
              ) : (
                puestosDisponibles.map((numero) => (
                  <option key={numero} value={numero}>Puesto {numero}</option>
                ))
              )}
            </select>
            {puestosDisponibles.length === 0 && (
              <p className="text-xs text-amber-500 mt-1.5">
                Todos los puestos están ocupados. Libera alguno lanzando un lote a producción antes de continuar.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Escaneo de la documentación (PDF)
            </label>
            <label className="flex items-center gap-2 w-full bg-slate-950 border border-dashed border-slate-700 hover:border-slate-600 text-sm text-slate-400 rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
              <FileText className="w-4 h-4 shrink-0" />
              <span className="truncate">{archivoEscaneo ? archivoEscaneo.name : 'Seleccionar PDF'}</span>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setArchivoEscaneo(e.target.files[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 p-6 pt-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando || puestosDisponibles.length === 0}
            className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            {guardando ? 'Guardando...' : 'Finalizar lote'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default FinalizarLoteModal