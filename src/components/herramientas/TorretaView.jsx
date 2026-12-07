const calcularPosicion = (numeroEstacion, total = 20, radio = 42) => {
  const angulo = ((numeroEstacion - 1) * (2 * Math.PI)) / total - Math.PI / 2
  const x = 50 + radio * Math.cos(angulo)
  const y = 50 + radio * Math.sin(angulo)
  return { left: `${x}%`, top: `${y}%` }
}

const ESTACIONES_MULTITOOL = new Set([11, 15])

const TorretaView = ({ posiciones, onVerMultitool }) => {
  const buscarPosicionNormal = (numero) =>
    posiciones.find((p) => p.numero_estacion === String(numero))

  const subPosicionesDe = (numero) =>
    posiciones.filter((p) => p.numero_estacion.startsWith(`${numero}-`))

  return (
    <div className="relative w-full max-w-xl aspect-square mx-auto">
      <div className="absolute inset-0 rounded-full border-2 border-slate-800" />

      {Array.from({ length: 20 }, (_, i) => i + 1).map((numero) => {
        const { left, top } = calcularPosicion(numero)

        if (ESTACIONES_MULTITOOL.has(numero)) {
          const subPosiciones = subPosicionesDe(numero)
          const ocupadas = subPosiciones.filter((p) => p.codigo_herramienta).length

          return (
            <button
              key={numero}
              onClick={() => onVerMultitool(numero, subPosiciones)}
              style={{ left, top }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <div className="w-14 h-14 rounded-full border-2 border-purple-500 bg-purple-500/10 text-purple-300 flex flex-col items-center justify-center hover:bg-purple-500/20 transition-colors">
                <span className="text-[10px] font-bold leading-none">{numero}</span>
                <span className="text-[8px] leading-tight mt-0.5">MT {ocupadas}/{subPosiciones.length}</span>
              </div>
            </button>
          )
        }

        const pos = buscarPosicionNormal(numero)
        const vacia = !pos?.codigo_herramienta

        return (
          <div
            key={numero}
            style={{ left, top }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          >
            <div
              title={pos?.codigo_herramienta ? `${pos.codigo_herramienta}${pos.medida_herramienta ? ` · ${pos.medida_herramienta}` : ''}` : 'Vacía'}
              className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center text-center
                ${vacia
                  ? 'border-dashed border-slate-700 text-slate-600'
                  : pos.es_index
                    ? 'border-blue-500 bg-blue-500/10 text-blue-300'
                    : 'border-slate-600 bg-slate-800 text-slate-200'
                }`}
            >
              <span className="text-[10px] font-bold leading-none">{numero}</span>
              <span className="text-[9px] leading-tight mt-0.5 px-1 truncate max-w-full">
                {pos?.codigo_herramienta || '—'}
              </span>
              {pos?.tipo && (
                <span className="text-[7px] text-slate-500 leading-none mt-0.5">{pos.tipo}</span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default TorretaView