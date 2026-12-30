import { useState } from 'react'
import { X, ArrowRightCircle, MessageSquare } from 'lucide-react'
import { useFases } from '../../context/fasesContexto'

// Confirmación al cerrar una fase, con una nota opcional que verá toda la
// oficina en la tarjeta del lote (se guarda con la fase que se cierra).
const CerrarFaseModal = ({ lote, onClose, onConfirmar }) => {
  const { nombres, nombreVisible, colorFase } = useFases()
  const [nota, setNota] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Lote antiguo en "Lanzado a producción" (fuera del proceso): empieza la primera fase
  const indice = nombres.indexOf(lote.fase_actual)
  const esInicio = indice === -1
  const siguiente = esInicio ? nombres[0] : nombres[indice + 1]

  const titulo = esInicio
    ? `Empezar ${nombreVisible(siguiente)}`
    : `Finalizar ${nombreVisible(lote.fase_actual)}`
  const explicacion = esInicio
    ? `El lote ${lote.codigo} empieza la fase "${nombreVisible(siguiente)}".`
    : siguiente
      ? `El lote ${lote.codigo} pasará a la fase "${nombreVisible(siguiente)}".`
      : `El lote ${lote.codigo} completa "${nombreVisible(lote.fase_actual)}" y finaliza todo el proceso.`

  const confirmar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    const hecho = await onConfirmar(lote, nota.trim())
    setGuardando(false)
    if (hecho) onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <form
        onSubmit={confirmar}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full"
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-lg font-bold text-slate-50">{titulo}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <span
              className="px-2 py-0.5 rounded-md text-xs font-bold text-white"
              style={{ backgroundColor: colorFase(lote.fase_actual) }}
            >
              {nombreVisible(lote.fase_actual)}
            </span>
            {siguiente && (
              <>
                <ArrowRightCircle className="w-4 h-4 text-slate-500" />
                <span
                  className="px-2 py-0.5 rounded-md text-xs font-bold text-white"
                  style={{ backgroundColor: colorFase(siguiente) }}
                >
                  {nombreVisible(siguiente)}
                </span>
              </>
            )}
          </div>
          <p className="text-sm text-slate-400">{explicacion}</p>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
              <MessageSquare className="w-3.5 h-3.5" />
              Nota para todos <span className="font-normal text-slate-500">(opcional)</span>
            </span>
            <textarea
              autoFocus
              rows={3}
              maxLength={500}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej.: faltan 2 piezas por repasar, quedan en el carro azul"
              className="w-full bg-slate-950 border border-slate-700 text-sm text-slate-50 rounded-lg px-3 py-2 resize-none focus:outline-none focus:border-slate-500"
            />
            <span className="block mt-1 text-xs text-slate-500">
              La verá toda la oficina en la tarjeta del lote, marcada con la fase {nombreVisible(lote.fase_actual)}.
            </span>
          </label>
        </div>

        <div className="flex justify-end gap-2 p-5 pt-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            <ArrowRightCircle className="w-4 h-4" />
            {guardando ? 'Guardando...' : nota.trim() ? `${titulo} y guardar nota` : titulo}
          </button>
        </div>
      </form>
    </div>
  )
}

export default CerrarFaseModal
