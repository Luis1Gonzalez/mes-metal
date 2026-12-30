import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, Image as ImageIcon, PencilRuler, UserCog } from 'lucide-react'

const formatearFecha = (fecha) =>
  new Date(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')

// Tarjeta de incidencia: lote, estado, descripción, personas y piezas
const IncidenciaCard = ({ incidencia, onClick }) => {
  const resuelta = incidencia.tiempo_resolucion_minutos != null

  return (
    // div con rol de botón (y no <button>) para poder llevar dentro el enlace al lote
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onClick()
        }
      }}
      className="cursor-pointer w-full h-full flex flex-col text-left bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-600 hover:-translate-y-0.5 transition-all animar-entrada"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          {incidencia.lote_id ? (
            <Link
              to={`/lotes?lote=${incidencia.lote_id}`}
              onClick={(e) => e.stopPropagation()}
              title="Ver el lote en el tablero"
              className="block text-sm font-semibold text-sky-400 hover:text-sky-300 hover:underline truncate"
            >
              {incidencia.lote_codigo}
            </Link>
          ) : (
            <p className="text-sm font-semibold text-slate-50 truncate">{incidencia.lote_codigo}</p>
          )}
          <p className="text-xs text-slate-500 mt-0.5">
            {formatearFecha(incidencia.fecha_reporte)} · {incidencia.reportado_por}
          </p>
        </div>
        <span
          className={`shrink-0 flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border ${
            resuelta
              ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
              : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
          }`}
        >
          {resuelta ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
          {resuelta ? `Resuelta · ${incidencia.tiempo_resolucion_minutos} min` : 'Pendiente'}
        </span>
      </div>

      {/* La descripción ocupa el espacio libre; personas y piezas quedan siempre abajo */}
      <p className="flex-1 text-sm text-slate-200 mb-4 line-clamp-3">{incidencia.descripcion}</p>

      <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mb-3">
        <p className="flex items-center gap-1.5 min-w-0" title="Dibujado por">
          <PencilRuler className="w-3.5 h-3.5 shrink-0 text-slate-500" />
          <span className="truncate">{incidencia.dibujado}</span>
        </p>
        <p className="flex items-center gap-1.5 min-w-0" title="Responsable de corregir">
          <UserCog className="w-3.5 h-3.5 shrink-0 text-slate-500" />
          <span className="truncate">{incidencia.responsable}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 min-h-6 pt-3 border-t border-slate-800">
        {incidencia.piezas_afectadas.slice(0, 3).map((pieza) => (
          <span key={pieza} className="text-[11px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
            {pieza}
          </span>
        ))}
        {incidencia.piezas_afectadas.length > 3 && (
          <span className="text-[11px] text-slate-500">+{incidencia.piezas_afectadas.length - 3}</span>
        )}
        {incidencia.imagenes_urls.length > 0 && (
          <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-500">
            <ImageIcon className="w-3.5 h-3.5" /> {incidencia.imagenes_urls.length}
          </span>
        )}
      </div>
    </div>
  )
}

export default IncidenciaCard
