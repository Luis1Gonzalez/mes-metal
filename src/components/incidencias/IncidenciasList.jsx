import IncidenciaCard from './IncidenciaCard'

const IncidenciasList = ({ incidencias, onSelectIncidencia }) => {
  if (incidencias.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 text-sm">No hay incidencias que coincidan con este filtro.</p>
      </div>
    )
  }

  return (
    // auto-rows-fr: todas las tarjetas con el mismo tamaño (el de la más alta)
    <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-4">
      {incidencias.map((incidencia) => (
        <IncidenciaCard
          key={incidencia.id}
          incidencia={incidencia}
          onClick={() => onSelectIncidencia(incidencia)}
        />
      ))}
    </div>
  )
}

export default IncidenciasList