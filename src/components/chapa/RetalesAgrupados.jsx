import RetalCard from './RetalCard'

const RetalesAgrupados = ({ retales, onEditarCantidad, onEliminar }) => {
  if (retales.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 text-sm">No hay retales registrados todavía.</p>
      </div>
    )
  }

  // Primer nivel: agrupamos por material
  const gruposPorMaterial = retales.reduce((acc, retal) => {
    const clave = retal.material
    if (!acc[clave]) acc[clave] = []
    acc[clave].push(retal)
    return acc
  }, {})

  const materialesOrdenados = Object.keys(gruposPorMaterial).sort()

  return (
    <div className="space-y-10">
      {materialesOrdenados.map((material) => {
        // Segundo nivel: dentro de cada material, agrupamos por espesor
        const gruposPorEspesor = gruposPorMaterial[material].reduce((acc, retal) => {
          const clave = retal.espesor
          if (!acc[clave]) acc[clave] = []
          acc[clave].push(retal)
          return acc
        }, {})

        const espesoresOrdenados = Object.keys(gruposPorEspesor).sort((a, b) => Number(a) - Number(b))

        return (
          <div key={material}>
            <h2 className="text-base font-bold text-white mb-4 pb-2 border-b border-slate-800">
              {material}
            </h2>

            <div className="space-y-6 pl-1">
              {espesoresOrdenados.map((espesor) => (
                <div key={espesor}>
                  <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">
                    Espesor {espesor} mm
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {gruposPorEspesor[espesor].map((retal) => (
                      <RetalCard
                        key={retal.id}
                        retal={retal}
                        onEditarCantidad={onEditarCantidad}
                        onEliminar={onEliminar}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default RetalesAgrupados