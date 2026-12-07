import { useState } from 'react'

const ChapaStockForm = ({ onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    material: '',
    espesor: '',
    ancho: '',
    largo: '',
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
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Material</label>
          <input
            type="text"
            required
            placeholder="ej: CHAPA BLANCA, GALVANIZADO..."
            value={formData.material}
            onChange={handleChange('material')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Espesor (mm)</label>
          <input
            type="number"
            step="0.1"
            required
            value={formData.espesor}
            onChange={handleChange('espesor')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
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
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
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
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors"
        >
          Guardar
        </button>
      </div>
    </form>
  )
}

export default ChapaStockForm