import { useEffect, useState } from 'react'
import { X, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'

// Elegir qué otros programadores participan en el lote (solo informativo)
const InvolucradosModal = ({ lote, onClose, onGuardar }) => {
  const [candidatos, setCandidatos] = useState(null)
  const [seleccion, setSeleccion] = useState(new Set(lote.involucrados.map((u) => u.id)))
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    supabase
      .from('profiles')
      .select('id, nombre, role')
      .in('role', ['programador', 'jefe_seccion'])
      .order('nombre')
      .then(({ data }) => setCandidatos((data ?? []).filter((p) => p.id !== lote.programador_id)))
  }, [lote.programador_id])

  const alternar = (id) => {
    setSeleccion((prev) => {
      const nueva = new Set(prev)
      if (nueva.has(id)) nueva.delete(id)
      else nueva.add(id)
      return nueva
    })
  }

  const handleGuardar = async () => {
    setGuardando(true)
    const hecho = await onGuardar(lote, [...seleccion])
    setGuardando(false)
    if (hecho) onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-50">Involucrar programadores</h2>
            <p className="text-xs text-slate-500">{lote.codigo} · es informativo, no les da permisos</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-2 max-h-80 overflow-y-auto">
          {!candidatos && <Loader2 className="w-5 h-5 animate-spin text-slate-500 mx-auto" />}
          {candidatos?.length === 0 && <p className="text-sm text-slate-500">No hay otros programadores.</p>}
          {candidatos?.map((p) => (
            <label key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={seleccion.has(p.id)}
                onChange={() => alternar(p.id)}
                className="accent-sky-500 w-4 h-4"
              />
              <span className="text-sm text-slate-200">{p.nombre}</span>
            </label>
          ))}
        </div>

        <div className="flex justify-end gap-3 p-5 pt-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleGuardar}
            disabled={guardando || !candidatos}
            className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            {guardando ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default InvolucradosModal
