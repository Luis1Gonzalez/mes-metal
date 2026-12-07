import { useEffect, useState } from 'react'
import { X, Loader2, Undo2 } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { useFases } from '../../context/fasesContexto'

// Pregunta al servidor qué pasará al deshacer (según el historial real del
// lote) y lo explica antes de confirmar. Lo que se ejecuta es lo que dijo el servidor.
const DeshacerFaseModal = ({ lote, onClose, onConfirmar }) => {
  const { nombreVisible } = useFases()
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState(null)
  const [ejecutando, setEjecutando] = useState(false)

  useEffect(() => {
    supabase.rpc('previsualizar_deshacer_fase', { p_lote_id: lote.id }).then(({ data, error }) => {
      if (error) setError(error.message)
      else setPlan(data)
    })
  }, [lote.id])

  const descripcion = () => {
    if (!plan) return null
    if (plan.accion === 'reabrir') {
      return (
        <>El lote <strong>{lote.codigo}</strong> dejará de estar entregado y volverá a la fase <strong>{nombreVisible(plan.fase_destino)}</strong>.</>
      )
    }
    if (plan.accion === 'fase_anterior') {
      return (
        <>El lote <strong>{lote.codigo}</strong> volverá de <strong>{nombreVisible(plan.fase_actual)}</strong> a <strong>{nombreVisible(plan.fase_destino)}</strong>. Se borrará del historial el paso a {nombreVisible(plan.fase_actual)}.</>
      )
    }
    return (
      <>El lote <strong>{lote.codigo}</strong> saldrá de producción y volverá a la estantería, al <strong>puesto {plan.puesto}</strong>. Se borrará su historial de fases.</>
    )
  }

  const handleConfirmar = async () => {
    setEjecutando(true)
    const hecho = await onConfirmar(lote)
    setEjecutando(false)
    if (hecho) onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-lg font-bold text-slate-50">Deshacer fase</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 text-sm text-slate-300 min-h-20">
          {error && <p className="text-red-400">{error}</p>}
          {!error && !plan && (
            <p className="flex items-center gap-2 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Consultando el historial del lote...
            </p>
          )}
          {plan && <p className="leading-relaxed">{descripcion()}</p>}
        </div>

        <div className="flex justify-end gap-3 p-5 pt-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleConfirmar}
            disabled={!plan || ejecutando}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            <Undo2 className="w-4 h-4" />
            {ejecutando ? 'Deshaciendo...' : 'Deshacer'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default DeshacerFaseModal
