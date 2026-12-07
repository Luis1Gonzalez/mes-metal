import { Trash2 } from 'lucide-react'

const ChapaStockTable = ({ formatos, onEliminar }) => {
  if (formatos.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 text-sm">No hay formatos de chapa registrados todavía.</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500 uppercase tracking-wide border-b border-slate-800">
            <th className="pb-3 pr-4">Material</th>
            <th className="pb-3 pr-4">Espesor</th>
            <th className="pb-3 pr-4">Ancho</th>
            <th className="pb-3 pr-4">Largo</th>
            <th className="pb-3"></th>
          </tr>
        </thead>
        <tbody>
          {formatos.map((f) => (
            <tr key={f.id} className="border-b border-slate-800/50">
              <td className="py-3 pr-4 text-slate-50 font-medium">{f.material}</td>
              <td className="py-3 pr-4 text-slate-300">{f.espesor} mm</td>
              <td className="py-3 pr-4 text-slate-300">{f.ancho} mm</td>
              <td className="py-3 pr-4 text-slate-300">{f.largo} mm</td>
              <td className="py-3">
                {onEliminar && (
                  <button
                    onClick={() => onEliminar(f.id)}
                    title="Eliminar formato"
                    className="text-red-400 hover:text-red-300 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default ChapaStockTable