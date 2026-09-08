import { useState } from 'react'
import { X } from 'lucide-react'

const compararEstaciones = (a, b) => {
  const [numA, subA] = a.numero_estacion.split('-').map(Number)
  const [numB, subB] = b.numero_estacion.split('-').map(Number)
  if (numA !== numB) return numA - numB
  return (subA || 0) - (subB || 0)
}

const TorretaEditModal = ({ posiciones, onClose, onGuardar }) => {
  const [filas, setFilas] = useState(
    posiciones
      .slice()
      .sort(compararEstaciones)
      .map((p) => ({
        id: p.id,
        numero_estacion: p.numero_estacion,
        tipo: p.tipo ?? '',
        es_index: p.es_index,
        codigo_herramienta: p.codigo_herramienta ?? '',
      }))
  )
  const [guardando, setGuardando] = useState(false)

  const actualizarFila = (id, campo, valor) => {
    setFilas((prev) =>
      prev.map((fila) => (fila.id === id ? { ...fila, [campo]: valor } : fila))
    )
  }

  const handleGuardar = async () => {
    setGuardando(true)
    await onGuardar(filas)
    setGuardando(false)
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white">Editar configuración de torreta</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 uppercase tracking-wide border-b border-slate-800">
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
                      className="w-16 bg-slate-950 border border-slate-800 text-xs text-white rounded-lg px-2 py-1.5 focus:outline-none focus:border-slate-600"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <select
                      value={fila.es_index ? 'index' : 'fija'}
                      onChange={(e) => actualizarFila(fila.id, 'es_index', e.target.value === 'index')}
                      className="bg-slate-950 border border-slate-800 text-xs text-white rounded-lg px-2 py-1.5 focus:outline-none focus:border-slate-600"
                    >
                      <option value="fija">Fija</option>
                      <option value="index">Index</option>
                    </select>
                  </td>
                  <td className="py-2">
                    <input
                      type="text"
                      placeholder="Vacía"
                      value={fila.codigo_herramienta}
                      onChange={(e) => actualizarFila(fila.id, 'codigo_herramienta', e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 text-xs text-white rounded-lg px-2 py-1.5 focus:outline-none focus:border-slate-600"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleGuardar}
            disabled={guardando}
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