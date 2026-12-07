import { useState } from 'react'
import { X, AlertTriangle } from 'lucide-react'

const compararEstaciones = (a, b) => {
  const [numA, subA] = a.numero_estacion.split('-').map(Number)
  const [numB, subB] = b.numero_estacion.split('-').map(Number)
  if (numA !== numB) return numA - numB
  return (subA || 0) - (subB || 0)
}

const campo =
  'bg-slate-950 border border-slate-800 text-xs text-slate-50 rounded-lg px-2 py-1.5 focus:outline-none focus:border-slate-600'

// Edición de la torreta: cada posición se asigna a un punzón del inventario.
// Se indica cuántas unidades libres quedan; el servidor hace la validación final.
const TorretaEditModal = ({ posiciones, punzones, onClose, onGuardar }) => {
  const [filas, setFilas] = useState(
    posiciones
      .slice()
      .sort(compararEstaciones)
      .map((p) => ({
        id: p.id,
        numero_estacion: p.numero_estacion,
        tipo: p.tipo ?? '',
        es_index: p.es_index,
        herramienta_id: p.herramienta_id ?? '',
      }))
  )
  const [guardando, setGuardando] = useState(false)

  const actualizarFila = (id, campoFila, valor) => {
    setFilas((prev) => prev.map((fila) => (fila.id === id ? { ...fila, [campoFila]: valor } : fila)))
  }

  // Unidades montadas de cada punzón con la edición actual
  const montados = filas.reduce((acc, f) => {
    if (f.herramienta_id) acc.set(f.herramienta_id, (acc.get(f.herramienta_id) ?? 0) + 1)
    return acc
  }, new Map())

  const excedidos = punzones.filter((p) => (montados.get(p.id) ?? 0) > p.stock)

  const handleGuardar = async () => {
    setGuardando(true)
    await onGuardar(filas)
    setGuardando(false)
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-50">Editar torreta</h2>
            <p className="text-xs text-slate-500">Asigna a cada posición un punzón del inventario</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          {punzones.length === 0 && (
            <p className="mb-4 text-xs text-amber-300">
              No hay punzones en el inventario. Añádelos en la pestaña Inventario para poder montarlos.
            </p>
          )}
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-800">
                <th className="pb-2 pr-3">Estación</th>
                <th className="pb-2 pr-3">Tipo</th>
                <th className="pb-2 pr-3">Autoindex</th>
                <th className="pb-2">Punzón</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => (
                <tr key={fila.id} className="border-b border-slate-800/50">
                  <td className="py-2 pr-3 text-slate-300 font-medium">{fila.numero_estacion}</td>
                  <td className="py-2 pr-3">
                    <input
                      type="text"
                      placeholder="—"
                      value={fila.tipo}
                      onChange={(e) => actualizarFila(fila.id, 'tipo', e.target.value)}
                      className={`w-16 ${campo}`}
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <select
                      value={fila.es_index ? 'index' : 'fija'}
                      onChange={(e) => actualizarFila(fila.id, 'es_index', e.target.value === 'index')}
                      className={campo}
                    >
                      <option value="fija">Fija</option>
                      <option value="index">Index</option>
                    </select>
                  </td>
                  <td className="py-2">
                    <select
                      value={fila.herramienta_id}
                      onChange={(e) => actualizarFila(fila.id, 'herramienta_id', e.target.value)}
                      className={`w-full ${campo}`}
                    >
                      <option value="">Vacía</option>
                      {punzones.map((p) => {
                        const esEste = p.id === fila.herramienta_id
                        const libres = p.stock - (montados.get(p.id) ?? 0)
                        return (
                          <option key={p.id} value={p.id} disabled={!esEste && libres <= 0}>
                            {p.codigo}
                            {p.medida ? ` · ${p.medida}` : ''}
                            {esEste ? '' : ` (${Math.max(libres, 0)} libres)`}
                          </option>
                        )
                      })}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {excedidos.length > 0 && (
          <p className="flex items-center gap-2 mx-6 mb-2 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Más posiciones que unidades en stock: {excedidos.map((p) => `${p.codigo} (${montados.get(p.id)}/${p.stock})`).join(', ')}
          </p>
        )}

        <div className="flex justify-end gap-3 p-6 border-t border-slate-800">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleGuardar}
            disabled={guardando || excedidos.length > 0}
            className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default TorretaEditModal
