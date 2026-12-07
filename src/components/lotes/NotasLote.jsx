import { useState } from 'react'
import { Pencil, Send, X, Check } from 'lucide-react'
import { useFases } from '../../context/fasesContexto'
import { fechaLegible, fechaCompleta } from '../../utils/fechas'

const NotaItem = ({ nota, esMia, onEditar }) => {
  const { nombreVisible, colorFase } = useFases()
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(nota.texto)
  const [guardando, setGuardando] = useState(false)

  const guardar = async (e) => {
    e.preventDefault()
    if (!texto.trim() || texto.trim() === nota.texto) {
      setEditando(false)
      return
    }
    setGuardando(true)
    const hecho = await onEditar(nota, texto)
    setGuardando(false)
    if (hecho) setEditando(false)
  }

  return (
    <li className="text-xs bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
      <div className="flex items-center gap-2 mb-1 text-slate-500">
        {nota.fase ? (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-white" style={{ backgroundColor: colorFase(nota.fase) }}>
            {nombreVisible(nota.fase)}
          </span>
        ) : (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-slate-300 bg-slate-700">Fuera de producción</span>
        )}
        <span className="text-slate-400">{nota.autor_nombre}</span>
        <span title={fechaCompleta(nota.created_at)}>· {fechaLegible(nota.created_at)}</span>
        {nota.editado_at && <span title={fechaCompleta(nota.editado_at)}>(editada)</span>}
        {esMia && !editando && (
          <button onClick={() => setEditando(true)} title="Editar nota" className="ml-auto text-slate-500 hover:text-slate-200">
            <Pencil className="w-3 h-3" />
          </button>
        )}
      </div>

      {editando ? (
        <form onSubmit={guardar} className="flex items-start gap-1">
          <textarea
            autoFocus
            rows={2}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="flex-1 bg-slate-950 border border-slate-700 text-xs text-slate-50 rounded-md px-2 py-1 focus:outline-none focus:border-slate-500 resize-none"
          />
          <button type="submit" disabled={guardando} title="Guardar" className="p-1 text-emerald-400 hover:text-emerald-300 disabled:opacity-50">
            <Check className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Cancelar"
            onClick={() => {
              setTexto(nota.texto)
              setEditando(false)
            }}
            className="p-1 text-slate-400 hover:text-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <p className="text-slate-200 whitespace-pre-wrap break-words">{nota.texto}</p>
      )}
    </li>
  )
}

// Notas por fase de un lote. Cada nota guarda la fase en la que se escribió.
const NotasLote = ({ lote, usuarioId, puedeEscribir, onCrear, onEditar }) => {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true)
    const hecho = await onCrear(lote, texto)
    setEnviando(false)
    if (hecho) setTexto('')
  }

  return (
    <div className="mt-3 pt-3 border-t border-slate-800 space-y-2">
      {lote.notas.length === 0 && <p className="text-xs text-slate-500">Sin notas todavía.</p>}
      <ul className="space-y-2">
        {lote.notas.map((nota) => (
          <NotaItem key={nota.id} nota={nota} esMia={nota.autor_id === usuarioId} onEditar={onEditar} />
        ))}
      </ul>

      {puedeEscribir && (
        <form onSubmit={enviar} className="flex items-end gap-2">
          <textarea
            rows={2}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={lote.fase_actual && lote.estado !== 'finalizada' ? 'Nota para esta fase...' : 'Nota...'}
            className="flex-1 bg-slate-950 border border-slate-800 text-xs text-slate-50 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-slate-600 resize-none"
          />
          <button
            type="submit"
            disabled={enviando || !texto.trim()}
            title="Añadir nota"
            className="p-2 text-slate-50 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 rounded-lg transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  )
}

export default NotasLote
