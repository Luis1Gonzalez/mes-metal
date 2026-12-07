import { Pencil, Trash2, AlertTriangle } from 'lucide-react'

const InventarioTable = ({ herramientas, montajes = new Map(), onEditar, onEliminar }) => {
  if (herramientas.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 text-sm">No hay herramientas registradas todavía.</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500 uppercase tracking-wide border-b border-slate-800">
            <th className="pb-3 pr-4">Tipo</th>
            <th className="pb-3 pr-4">Código</th>
            <th className="pb-3 pr-4">Descripción</th>
            <th className="pb-3 pr-4">Medida</th>
            <th className="pb-3 pr-4">Stock</th>
            <th className="pb-3 pr-4">Ubicación</th>
            <th className="pb-3 pr-4">En torreta</th>
            <th className="pb-3"></th>
          </tr>
        </thead>
        <tbody>
          {herramientas.map((h) => {
            const stockBajo = h.stock < h.stock_minimo

            return (
              <tr key={h.id} className="border-b border-slate-800/50">
                <td className="py-3 pr-4">
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                      h.tipo === 'punzon'
                        ? 'text-blue-400 bg-blue-500/10 border-blue-500/20'
                        : 'text-purple-400 bg-purple-500/10 border-purple-500/20'
                    }`}
                  >
                    {h.tipo === 'punzon' ? 'Punzón' : 'Matriz'}
                  </span>
                </td>
                <td className="py-3 pr-4 text-slate-50 font-medium">{h.codigo}</td>
                <td className="py-3 pr-4 text-slate-400">{h.descripcion || '—'}</td>
                <td className="py-3 pr-4 text-slate-400">{h.medida || '—'}</td>
                <td className="py-3 pr-4">
                  <span className={`flex items-center gap-1 ${stockBajo ? 'text-red-400' : 'text-slate-300'}`}>
                    {stockBajo && <AlertTriangle className="w-3.5 h-3.5" />}
                    {h.stock}
                  </span>
                </td>
                <td className="py-3 pr-4 text-slate-400">{h.ubicacion || '—'}</td>
                <td className="py-3 pr-4">
                  {montajes.get(h.id)?.length ? (
                    <span
                      className={`text-xs ${montajes.get(h.id).length > h.stock ? 'text-red-400' : 'text-sky-300'}`}
                      title={`Montado en ${montajes.get(h.id).length} de ${h.stock} unidades`}
                    >
                      {montajes.get(h.id).join(', ')}
                    </span>
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onEditar(h)}
                      className="text-slate-400 hover:text-slate-50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onEliminar(h.id)}
                      className="text-red-400 hover:text-red-300 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default InventarioTable