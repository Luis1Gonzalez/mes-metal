import { Minus, Plus, Trash2 } from 'lucide-react'

const formatearArea = (ancho, largo) =>
  ((ancho * largo) / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 2 })

// Tarjeta de retal: medidas bien visibles y cantidad con − / +
const RetalCard = ({ retal, ocupado, onAjustar, onEliminar }) => {
  const agotado = retal.cantidad === 0
  const botonCantidad =
    'w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 transition-colors'

  return (
    <div
      className={`bg-slate-900 border rounded-xl p-4 animar-entrada transition-opacity ${
        agotado ? 'border-slate-800 opacity-60' : 'border-slate-700/70'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-mono text-teal-400">{retal.codigo}</span>
        {agotado && <span className="text-[10px] font-semibold uppercase text-slate-400">Agotado</span>}
      </div>

      <p className="text-lg font-bold text-slate-50 leading-tight tabular-nums">
        {retal.ancho} × {retal.largo}
        <span className="text-xs font-normal text-slate-500"> mm</span>
      </p>
      <p className="text-xs text-slate-500 mb-3">{formatearArea(retal.ancho, retal.largo)} m² por unidad</p>

      <div className="flex items-center justify-between gap-2">
        {onAjustar ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => onAjustar(retal, -1)}
              disabled={agotado || ocupado}
              title="Restar una unidad"
              className={botonCantidad}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-lg font-bold text-slate-50 tabular-nums">{retal.cantidad}</span>
            <button onClick={() => onAjustar(retal, 1)} disabled={ocupado} title="Sumar una unidad" className={botonCantidad}>
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <p className="text-sm text-slate-300">
            <span className="text-lg font-bold text-slate-50 tabular-nums">{retal.cantidad}</span> uds.
          </p>
        )}

        {onEliminar && (
          <button
            onClick={() => onEliminar(retal)}
            disabled={ocupado}
            title="Eliminar retal"
            className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}

export default RetalCard
