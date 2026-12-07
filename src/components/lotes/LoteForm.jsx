import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'

const LoteForm = ({ obtenerCodigoPropuesto, onSubmit, onCancel }) => {
  const [codigoPropuesto, setCodigoPropuesto] = useState(null)
  const [creando, setCreando] = useState(false)

  useEffect(() => {
    obtenerCodigoPropuesto()
      .then(setCodigoPropuesto)
      .catch(() => setCodigoPropuesto(null))
  }, [obtenerCodigoPropuesto])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setCreando(true)
    await onSubmit()
    setCreando(false)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div>
        <p className="block text-sm font-medium text-slate-300 mb-1.5">Código previsto</p>
        <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 min-h-9.5">
          {codigoPropuesto ? (
            <span className="text-sm font-mono font-semibold text-slate-50">{codigoPropuesto}</span>
          ) : (
            <Loader2 className="w-4 h-4 text-slate-500 animate-spin" />
          )}
        </div>
        <p className="text-xs text-slate-500 mt-1.5">
          Lo asigna el sistema al crear el lote: LOTE + fecha de hoy (DDMMAA) + número de lote del día.
          Si otra persona crea uno a la vez, el número puede cambiar.
        </p>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={creando}
          className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 rounded-lg transition-colors"
        >
          {creando ? 'Creando...' : 'Crear lote'}
        </button>
      </div>
    </form>
  )
}

export default LoteForm
