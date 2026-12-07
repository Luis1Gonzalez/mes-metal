import { useState } from 'react'

const HerramientaForm = ({ herramientaInicial, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    tipo: herramientaInicial?.tipo ?? 'punzon',
    codigo: herramientaInicial?.codigo ?? '',
    descripcion: herramientaInicial?.descripcion ?? '',
    medida: herramientaInicial?.medida ?? '',
    stock: herramientaInicial?.stock ?? 0,
    stock_minimo: herramientaInicial?.stock_minimo ?? 0,
    ubicacion: herramientaInicial?.ubicacion ?? '',
  })

  const handleChange = (campo) => (e) => {
    const valor = e.target.value
    setFormData((prev) => ({ ...prev, [campo]: valor }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit({
      ...formData,
      stock: Number(formData.stock),
      stock_minimo: Number(formData.stock_minimo),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Tipo</label>
          <select
            value={formData.tipo}
            onChange={handleChange('tipo')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          >
            <option value="punzon">Punzón</option>
            <option value="matriz">Matriz</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Código</label>
          <input
            type="text"
            required
            value={formData.codigo}
            onChange={handleChange('codigo')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Descripción</label>
          <input
            type="text"
            value={formData.descripcion}
            onChange={handleChange('descripcion')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Medida / holgura</label>
          <input
            type="text"
            placeholder="ej: 0.3mm"
            value={formData.medida}
            onChange={handleChange('medida')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Ubicación</label>
          <input
            type="text"
            value={formData.ubicacion}
            onChange={handleChange('ubicacion')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Stock</label>
          <input
            type="number"
            min="0"
            value={formData.stock}
            onChange={handleChange('stock')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Stock mínimo</label>
          <input
            type="number"
            min="0"
            value={formData.stock_minimo}
            onChange={handleChange('stock_minimo')}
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
          className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
        >
          Guardar
        </button>
      </div>
    </form>
  )
}

export default HerramientaForm