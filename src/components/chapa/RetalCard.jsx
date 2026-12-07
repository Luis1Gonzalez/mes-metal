import { Trash2, Pencil } from 'lucide-react'

const RetalCard = ({ retal, onEditarCantidad, onEliminar }) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
      <p className="text-xs font-mono text-teal-400 mb-2">{retal.codigo}</p>

      <div className="text-sm text-slate-300 space-y-0.5 mb-3">
        <p className="text-white font-medium">{retal.material}</p>
        <p>{retal.ancho} x {retal.largo} mm</p>
        <p className="text-slate-500">Cantidad: {retal.cantidad}</p>
      </div>

      {onEliminar && (
      <div className="flex items-center gap-2">
        <button
          onClick={() => onEditarCantidad(retal)}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
          Editar
        </button>
        <button
          onClick={() => onEliminar(retal.id)}
          className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Eliminar
        </button>
      </div>
      )}
    </div>
  )
}

export default RetalCard