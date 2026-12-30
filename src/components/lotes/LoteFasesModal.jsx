import { useState, useEffect } from 'react'
import { X, CheckCircle2, Circle, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { calcularFasesConEstado, LANZADO } from '../../utils/calcularFasesConEstado'
import { useFases } from '../../context/fasesContexto'

const formatFechaHora = (fecha) => {
  if (!fecha) return null
  return new Date(fecha).toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const LoteFasesModal = ({ lote, onClose }) => {
  const { nombres, nombreVisible } = useFases()
  const [historial, setHistorial] = useState([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const cargarHistorial = async () => {
      setCargando(true)

      const { data, error } = await supabase
        .from('lote_fases_historial')
        .select('fase, fecha_cambio, cambiado:profiles!cambiado_por(nombre)')
        .eq('lote_id', lote.id)
        .order('fecha_cambio', { ascending: true })

      if (!error) {
        setHistorial(data)
      }

      setCargando(false)
    }

    cargarHistorial()
  }, [lote.id])

  const fasesConEstado = calcularFasesConEstado(lote, historial, nombres)

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-lg font-bold text-slate-50">Fases de {lote.codigo}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {cargando ? (
            <div className="flex items-center justify-center gap-2 text-slate-400 py-10">
              <Loader2 className="w-5 h-5 animate-spin" />
              Cargando historial...
            </div>
          ) : (
            <div className="space-y-4">
              {fasesConEstado.map((f) => (
                <div key={f.fase} className="flex gap-3">
                  <div className="pt-0.5">
                    {f.estado === 'completada' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : f.estado === 'actual' ? (
                      <CheckCircle2 className="w-5 h-5 text-purple-400" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-700" />
                    )}
                  </div>

                  <div className="flex-1">
                    <p
                      className={`text-sm font-semibold ${
                        f.estado === 'completada'
                          ? 'text-slate-500'
                          : f.estado === 'actual'
                            ? 'text-purple-300'
                            : 'text-slate-600'
                      }`}
                    >
                      {nombreVisible(f.fase)}
                      {f.estado === 'actual' && (
                        <span className="ml-2 text-xs font-normal text-purple-400">(en curso)</span>
                      )}
                    </p>

                    {f.fechaInicio && (
                      <div className="text-xs text-slate-500 mt-0.5 space-y-0.5">
                        <p>{f.fase === LANZADO ? 'Fecha' : 'Inicio'}: {formatFechaHora(f.fechaInicio)}</p>
                        {f.fechaFin && <p>Fin: {formatFechaHora(f.fechaFin)}</p>}
                        {f.cambiadoPor && <p>Por: {f.cambiadoPor}</p>}
                        {f.duracion && <p>Duración: {f.duracion}</p>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default LoteFasesModal