import { useState } from 'react'
import RetalCard from './RetalCard'

const agrupar = (lista, clave) =>
  lista.reduce((acc, item) => {
    const k = item[clave]
    if (!acc.has(k)) acc.set(k, [])
    acc.get(k).push(item)
    return acc
  }, new Map())

const unidades = (lista) => lista.reduce((suma, r) => suma + r.cantidad, 0)

// Retales agrupados por material y, dentro, por espesor; con filtro por material
const RetalesAgrupados = ({ retales, ocupados, onAjustar, onEliminar }) => {
  const [filtroMaterial, setFiltroMaterial] = useState('')

  if (retales.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 text-sm">No hay retales registrados todavía.</p>
      </div>
    )
  }

  const porMaterial = agrupar(retales, 'material')
  const materiales = [...porMaterial.keys()].sort((a, b) => a.localeCompare(b))
  const visibles = filtroMaterial ? [filtroMaterial] : materiales

  const chip = (activo) =>
    `px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
      activo ? 'bg-teal-600 border-teal-600 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'
    }`

  return (
    <div className="space-y-8">
      {materiales.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setFiltroMaterial('')} className={chip(!filtroMaterial)}>
            Todos ({unidades(retales)})
          </button>
          {materiales.map((m) => (
            <button key={m} onClick={() => setFiltroMaterial(m)} className={chip(filtroMaterial === m)}>
              {m} ({unidades(porMaterial.get(m))})
            </button>
          ))}
        </div>
      )}

      {visibles.map((material) => {
        const delMaterial = porMaterial.get(material) ?? []
        const porEspesor = agrupar(delMaterial, 'espesor')
        const espesores = [...porEspesor.keys()].sort((a, b) => Number(a) - Number(b))

        return (
          <section key={material}>
            <h2 className="flex items-baseline justify-between text-base font-bold text-slate-50 mb-4 pb-2 border-b border-slate-800">
              {material}
              <span className="text-xs font-normal text-slate-500">
                {delMaterial.length} medidas · {unidades(delMaterial)} uds.
              </span>
            </h2>

            <div className="space-y-6 pl-1">
              {espesores.map((espesor) => {
                const lista = [...porEspesor.get(espesor)].sort((a, b) => b.ancho * b.largo - a.ancho * a.largo)
                return (
                  <div key={espesor}>
                    <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">
                      Espesor {Number(espesor).toLocaleString('es-ES')} mm
                      <span className="ml-2 normal-case font-normal text-slate-600">{unidades(lista)} uds.</span>
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {lista.map((retal) => (
                        <RetalCard
                          key={retal.id}
                          retal={retal}
                          ocupado={ocupados.has(retal.id)}
                          onAjustar={onAjustar}
                          onEliminar={onEliminar}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default RetalesAgrupados
