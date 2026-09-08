const IncidenciaCard = ({ incidencia, onClick }) => {
  const fechaFormateada = new Date(incidencia.fecha_reporte).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  return (
    <div
      onClick={onClick}
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 cursor-pointer hover:border-slate-700 transition-colors"
    >
      <div className="mb-3">
        <p className="text-sm font-semibold text-white">{incidencia.lote_codigo}</p>
        <p className="text-xs text-slate-400 mt-0.5">{fechaFormateada}</p>
      </div>

      <p className="text-sm text-slate-300 mb-3">{incidencia.descripcion}</p>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400 mb-3">
        <p><span className="text-slate-500">Reportó:</span> {incidencia.reportado_por}</p>
        <p><span className="text-slate-500">Dibujó:</span> {incidencia.dibujado}</p>
        <p><span className="text-slate-500">Responsable:</span> {incidencia.responsable}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {incidencia.piezas_afectadas.map((pieza) => (
          <span
            key={pieza}
            className="text-xs font-mono text-slate-400 bg-slate-800 px-2 py-1 rounded"
          >
            {pieza}
          </span>
        ))}
        {incidencia.tiempo_resolucion_minutos != null && (
          <span className="text-xs text-slate-500 ml-auto">
            Corregido en {incidencia.tiempo_resolucion_minutos} minutos.
          </span>
        )}
      </div>
    </div>
  )
}

export default IncidenciaCard