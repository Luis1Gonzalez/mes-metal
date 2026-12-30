import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, Loader2, Plus, CheckCircle2, Clock, ChevronRight } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'

// Incidencias de un lote, con acceso a cada una.
// soloProgramacion: el lote ya salió de programación; solo se ven las que se
// crearon mientras se programaba y no se pueden añadir más desde aquí.
const IncidenciasLoteModal = ({ lote, onClose, soloProgramacion = false }) => {
  const navigate = useNavigate()
  const [incidencias, setIncidencias] = useState(null)

  useEffect(() => {
    supabase
      .from('incidencias')
      .select('id, fecha_reporte, created_at, descripcion, tiempo_resolucion_minutos, responsable:ingenieros!responsable_id(nombre)')
      .eq('lote_id', lote.id)
      .order('fecha_reporte', { ascending: false })
      .then(({ data }) => {
        const todas = data ?? []
        setIncidencias(
          soloProgramacion && lote.fecha_finalizacion
            ? todas.filter((i) => i.created_at <= lote.fecha_finalizacion)
            : todas
        )
      })
  }, [lote.id, lote.fecha_finalizacion, soloProgramacion])

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-50">Incidencias de {lote.codigo}</h2>
            {soloProgramacion && <p className="text-xs text-slate-500 mt-0.5">Las registradas durante la programación</p>}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-2 overflow-y-auto">
          {!incidencias && <Loader2 className="w-5 h-5 animate-spin text-slate-500 mx-auto" />}
          {incidencias?.length === 0 && (
            <p className="text-sm text-slate-500">
              {soloProgramacion ? 'No se registraron incidencias durante la programación.' : 'Este lote no tiene incidencias.'}
            </p>
          )}
          {incidencias?.map((i) => {
            const resuelta = i.tiempo_resolucion_minutos != null
            return (
              <button
                key={i.id}
                onClick={() => navigate(`/incidencias?ver=${i.id}`)}
                className="w-full flex items-center gap-3 text-left p-3 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
              >
                {resuelta ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <Clock className="w-4 h-4 shrink-0 text-amber-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-200 truncate">{i.descripcion}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(i.fecha_reporte).toLocaleDateString('es-ES')}
                    {i.responsable?.nombre && ` · ${i.responsable.nombre}`}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-slate-600" />
              </button>
            )
          })}
        </div>

        {!soloProgramacion && (
        <div className="flex justify-end p-5 pt-0">
          <button
            onClick={() => navigate(`/incidencias?nueva=${lote.id}`)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nueva incidencia para este lote
          </button>
        </div>
        )}
      </div>
    </div>
  )
}

export default IncidenciasLoteModal
