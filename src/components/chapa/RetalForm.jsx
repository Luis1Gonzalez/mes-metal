import { useState } from 'react'

const RetalForm = ({ materialesDisponibles, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    material: materialesDisponibles[0] ?? '',
    espesor: '',
    ancho: '',
    largo: '',
    cantidad: 1,
  })

  const handleChange = (campo) => (e) => {
    setFormData((prev) => ({ ...prev, [campo]: e.target.value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit({
      material: formData.material,
      espesor: Number(formData.espesor),
      ancho: Number(formData.ancho),
      largo: Number(formData.largo),
      cantidad: Number(formData.cantidad),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div className="grid grid-cols-2 gap-5">
        <div className="col-span-2">
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Material</label>
          <select
            required
            disabled={materialesDisponibles.length === 0}
            value={formData.material}
            onChange={handleChange('material')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600 disabled:opacity-50"
          >
            {materialesDisponibles.length === 0 ? (
              <option value="">No hay materiales con stock disponible</option>
            ) : (
              materialesDisponibles.map((material) => (
                <option key={material} value={material}>{material}</option>
              ))
            )}
          </select>
          {materialesDisponibles.length === 0 && (
            <p className="text-xs text-amber-500 mt-1.5">
              Agrega primero un formato con stock en la pestaña "Stock".
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Espesor (mm)</label>
          <input
            type="number"
            step="0.1"
            required
            value={formData.espesor}
            onChange={handleChange('espesor')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Cantidad</label>
          <input
            type="number"
            min="1"
            required
            value={formData.cantidad}
            onChange={handleChange('cantidad')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Ancho (mm)</label>
          <input
            type="number"
            step="0.1"
            required
            value={formData.ancho}
            onChange={handleChange('ancho')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Largo (mm)</label>
          <input
            type="number"
            step="0.1"
            required
            value={formData.largo}
            onChange={handleChange('largo')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>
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
          disabled={materialesDisponibles.length === 0}
          className="px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          Guardar
        </button>
      </div>
    </form>
  )
}

export default RetalForm