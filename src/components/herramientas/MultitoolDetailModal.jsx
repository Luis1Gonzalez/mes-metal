import { X } from 'lucide-react'

const MultitoolDetailModal = ({ numeroEstacion, subPosiciones, onClose }) => {
  const ordenadas = [...subPosiciones].sort((a, b) => {
    const numA = Number(a.numero_estacion.split('-')[1])
    const numB = Number(b.numero_estacion.split('-')[1])
    return numA - numB
  })

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-lg font-bold text-slate-50">Multitool — Estación {numeroEstacion}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-3 sm:grid-cols-4 gap-4">
          {ordenadas.map((pos) => (
            <div key={pos.id} className="flex flex-col items-center gap-1.5">
              <div
                className={`w-16 h-16 rounded-full border-2 flex items-center justify-center text-center
                  ${pos.codigo_herramienta
                    ? 'border-slate-600 bg-slate-800 text-slate-200'
                    : 'border-dashed border-slate-700 text-slate-600'
                  }`}
              >
                <span className="text-[10px] px-1 truncate max-w-full" title={pos.medida_herramienta ?? undefined}>
                  {pos.codigo_herramienta || '—'}
                </span>
              </div>
              <span className="text-xs text-slate-500">{pos.numero_estacion}</span>
              {pos.medida_herramienta && <span className="text-[10px] text-slate-600 -mt-1">{pos.medida_herramienta}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default MultitoolDetailModal