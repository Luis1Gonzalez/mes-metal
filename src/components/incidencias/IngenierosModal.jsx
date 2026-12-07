import { useState } from 'react'
import { X, Plus, Pencil, Check, Trash2, EyeOff, Eye } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'

// Catálogo de ingenieros para "Dibujado por" y "Responsable" (programadores).
// Un ingeniero que ya aparece en incidencias no se borra: se desactiva.
const IngenierosModal = ({ ingenieros, onCambio, onClose }) => {
  const [nuevo, setNuevo] = useState('')
  const [editando, setEditando] = useState(null) // { id, nombre }
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState(null)

  const ejecutar = async (operacion, mensajeError) => {
    setOcupado(true)
    setError(null)
    const { error: err } = await operacion
    setOcupado(false)
    if (err) {
      setError(err.code === '23505' ? 'Ya hay un ingeniero con ese nombre.' : `${mensajeError}: ${err.message}`)
      return false
    }
    await onCambio()
    return true
  }

  const añadir = async (e) => {
    e.preventDefault()
    if (!nuevo.trim()) return
    if (await ejecutar(supabase.from('ingenieros').insert({ nombre: nuevo.trim() }), 'No se pudo añadir')) setNuevo('')
  }

  const renombrar = async (e) => {
    e.preventDefault()
    if (!editando.nombre.trim()) return
    const hecho = await ejecutar(
      supabase.from('ingenieros').update({ nombre: editando.nombre.trim() }).eq('id', editando.id),
      'No se pudo renombrar'
    )
    if (hecho) setEditando(null)
  }

  const alternarActivo = (ing) =>
    ejecutar(supabase.from('ingenieros').update({ activo: !ing.activo }).eq('id', ing.id), 'No se pudo cambiar')

  const borrar = async (ing) => {
    if (!window.confirm(`¿Eliminar a ${ing.nombre} del catálogo?`)) return
    setOcupado(true)
    setError(null)
    const { error: err } = await supabase.from('ingenieros').delete().eq('id', ing.id)
    setOcupado(false)
    if (err) {
      setError(
        err.code === '23503'
          ? `${ing.nombre} aparece en incidencias y no se puede eliminar. Desactívalo para que no se ofrezca en las nuevas.`
          : `No se pudo eliminar: ${err.message}`
      )
      return
    }
    await onCambio()
  }

  const ordenados = [...ingenieros].sort((a, b) => b.activo - a.activo || a.nombre.localeCompare(b.nombre))

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-lg font-bold text-slate-50">Catálogo de ingenieros</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={añadir} className="flex gap-2 p-5 pb-3">
          <input
            value={nuevo}
            onChange={(e) => setNuevo(e.target.value)}
            placeholder="Nombre del ingeniero"
            className="flex-1 bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
          <button
            type="submit"
            disabled={ocupado || !nuevo.trim()}
            className="flex items-center gap-1 px-3 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" /> Añadir
          </button>
        </form>

        {error && <p className="mx-5 mb-2 text-xs text-red-400">{error}</p>}

        <ul className="px-5 pb-5 space-y-1 overflow-y-auto">
          {ordenados.length === 0 && <li className="text-sm text-slate-500">Todavía no hay ingenieros.</li>}
          {ordenados.map((ing) => (
            <li key={ing.id} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-800/60">
              {editando?.id === ing.id ? (
                <form onSubmit={renombrar} className="flex flex-1 items-center gap-1">
                  <input
                    autoFocus
                    value={editando.nombre}
                    onChange={(e) => setEditando({ ...editando, nombre: e.target.value })}
                    onKeyDown={(e) => e.key === 'Escape' && setEditando(null)}
                    className="flex-1 bg-slate-950 border border-slate-700 text-sm text-slate-50 rounded-md px-2 py-1 focus:outline-none"
                  />
                  <button type="submit" disabled={ocupado} title="Guardar" className="p-1 text-emerald-400 hover:text-emerald-300">
                    <Check className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <>
                  <span className={`flex-1 text-sm ${ing.activo ? 'text-slate-200' : 'text-slate-500 line-through'}`}>{ing.nombre}</span>
                  <button onClick={() => setEditando({ id: ing.id, nombre: ing.nombre })} disabled={ocupado} title="Renombrar" className="p-1 text-slate-500 hover:text-slate-50">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => alternarActivo(ing)}
                    disabled={ocupado}
                    title={ing.activo ? 'Desactivar (no se ofrecerá en nuevas incidencias)' : 'Reactivar'}
                    className="p-1 text-slate-500 hover:text-slate-50"
                  >
                    {ing.activo ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button onClick={() => borrar(ing)} disabled={ocupado} title="Eliminar" className="p-1 text-slate-500 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default IngenierosModal
