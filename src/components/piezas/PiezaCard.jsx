import { Package } from 'lucide-react'

const PiezaCard = ({ pieza, onClick }) => {
  return (
    <button
      onClick={onClick}
      className="text-left bg-slate-900 border border-slate-800 rounded-xl overflow-hidden hover:border-slate-700 transition-colors flex flex-col h-56"
    >
      <div className="h-36 bg-white flex items-center justify-center p-3 shrink-0">
        {pieza.imagen_url ? (
          <img
            src={pieza.imagen_url}
            alt={pieza.nombre}
            className="max-w-full max-h-full object-contain"
          />
        ) : (
          <Package className="w-8 h-8 text-slate-300" />
        )}
      </div>

      <div className="p-3 flex-1 flex flex-col justify-center">
        <p className="text-xs font-mono text-slate-500 mb-1 truncate">{pieza.codigo}</p>
        <p className="text-sm font-semibold text-slate-50 line-clamp-2">{pieza.nombre}</p>
      </div>
    </button>
  )
}

export default PiezaCard