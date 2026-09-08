import { useState } from 'react'

const LoteForm = ({ onSubmit, onCancel }) => {
  const [codigo, setCodigo] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit(codigo.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">Código del lote</label>
        <input
          type="text"
          required
          placeholder="26LOTE 28/31_2"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
        />
        <p className="text-xs text-slate-500 mt-1.5">
          Escribe el código exacto tal como viene en la portada impresa.
        </p>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
        >
          Crear lote
        </button>
      </div>
    </form>
  )
}

export default LoteForm