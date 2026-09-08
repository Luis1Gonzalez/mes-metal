const formatearMes = (valor) => {
  const [anio, mes] = valor.split('-')
  const fecha = new Date(anio, mes - 1)
  const texto = fecha.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

const IncidenciaFilters = ({
  incidencias,
  filtroMes,
  setFiltroMes,
  filtroDibujado,
  setFiltroDibujado,
}) => {
  // Derivamos las opciones directamente de los datos existentes,
  // así el filtro nunca queda desactualizado si cambian los datos.
  const meses = [...new Set(incidencias.map((i) => i.fecha_reporte.slice(0, 7)))].sort().reverse()
  const ingenieros = [...new Set(incidencias.map((i) => i.dibujado))].sort()

  return (
    <div className="flex flex-wrap gap-3">
      <select
        value={filtroMes}
        onChange={(e) => setFiltroMes(e.target.value)}
        className="bg-slate-900 border border-slate-800 text-sm text-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
      >
        <option value="todos">Todos los meses</option>
        {meses.map((mes) => (
          <option key={mes} value={mes}>{formatearMes(mes)}</option>
        ))}
      </select>

      <select
        value={filtroDibujado}
        onChange={(e) => setFiltroDibujado(e.target.value)}
        className="bg-slate-900 border border-slate-800 text-sm text-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
      >
        <option value="todos">Todos los ingenieros</option>
        {ingenieros.map((ingeniero) => (
          <option key={ingeniero} value={ingeniero}>{ingeniero}</option>
        ))}
      </select>
    </div>
  )
}

export default IncidenciaFilters