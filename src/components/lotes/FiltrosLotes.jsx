import { Search, X } from 'lucide-react'
import { useFases } from '../../context/fasesContexto'
import { ESTADOS_FILTRO, FILTROS_VACIOS } from '../../utils/filtrosLotes'

const FiltrosLotes = ({ filtros, onChange, total, visibles }) => {
  const { fases, nombreVisible } = useFases()
  const activos = filtros.texto || filtros.estado || filtros.fase
  const cambiar = (campo) => (e) => onChange({ ...filtros, [campo]: e.target.value })

  const claseSelect =
    'bg-slate-900 border border-slate-800 text-sm text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600'

  return (
    <div className="flex flex-wrap items-center gap-2 mb-5">
      <div className="relative flex-1 min-w-48">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="search"
          value={filtros.texto}
          onChange={cambiar('texto')}
          placeholder="Buscar por código..."
          className="w-full bg-slate-900 border border-slate-800 text-sm text-slate-50 rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-slate-600"
        />
      </div>

      <select value={filtros.estado} onChange={cambiar('estado')} className={claseSelect} aria-label="Filtrar por estado">
        <option value="">Todos los estados</option>
        {ESTADOS_FILTRO.map((e) => (
          <option key={e.valor} value={e.valor}>{e.etiqueta}</option>
        ))}
      </select>

      <select value={filtros.fase} onChange={cambiar('fase')} className={claseSelect} aria-label="Filtrar por fase">
        <option value="">Todas las fases</option>
        {fases.map((f) => (
          <option key={f.nombre} value={f.nombre}>{nombreVisible(f.nombre)}</option>
        ))}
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
