import { Search, X } from 'lucide-react'
import { useFases } from '../../context/fasesContexto'
import { ESTADOS_TABLERO, FILTROS_VACIOS } from '../../utils/filtrosLotes'

// Un solo desplegable con dos grupos: estados del lote y fases del proceso.
// El valor lleva prefijo ("estado:..." / "fase:...") para saber cuál se eligió.
const FiltrosLotes = ({ filtros, onChange, total, visibles }) => {
  const { fases, nombreVisible } = useFases()
  const activos = filtros.texto || filtros.estado || filtros.fase

  // La primera fase ("Lanzado a producción") es la entrada al proceso, no una fase de taller
  const fasesProceso = fases.slice(1)

  const valorSelect = filtros.estado ? `estado:${filtros.estado}` : filtros.fase ? `fase:${filtros.fase}` : ''

  const cambiarSelect = (e) => {
    const [tipo, ...resto] = e.target.value.split(':')
    const valor = resto.join(':')
    onChange({ ...filtros, estado: tipo === 'estado' ? valor : '', fase: tipo === 'fase' ? valor : '' })
  }

  return (
    <div className="flex flex-wrap items-center gap-2 mb-6">
      <div className="relative flex-1 min-w-48 max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="search"
          value={filtros.texto}
          onChange={(e) => onChange({ ...filtros, texto: e.target.value })}
          placeholder="Buscar lote..."
          className="w-full bg-slate-900 border border-slate-800 text-sm text-slate-50 rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-slate-600"
        />
      </div>

      <select
        value={valorSelect}
        onChange={cambiarSelect}
        aria-label="Filtrar por estado o fase"
        className="bg-slate-900 border border-slate-800 text-sm text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
      >
        <option value="">Todos los estados</option>
        <optgroup label="Estados">
          {ESTADOS_TABLERO.map((e) => (
            <option key={e.valor} value={`estado:${e.valor}`}>{e.etiqueta}</option>
          ))}
        </optgroup>
        <optgroup label="Fases">
          {fasesProceso.map((f) => (
            <option key={f.nombre} value={`fase:${f.nombre}`}>{nombreVisible(f.nombre)}</option>
          ))}
        </optgroup>
      </select>

      {activos && (
        <button
          onClick={() => onChange(FILTROS_VACIOS)}
          className="flex items-center gap-1 px-3 py-2 text-sm text-slate-400 hover:text-slate-50 transition-colors"
        >
          <X className="w-4 h-4" /> Limpiar ({visibles} de {total})
        </button>
      )}
    </div>
  )
}

export default FiltrosLotes
