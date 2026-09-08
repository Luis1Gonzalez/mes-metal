import { useState } from 'react'
import { X } from 'lucide-react'

const MAX_IMAGENES = 2

// Construye la fecha de HOY en formato YYYY-MM-DD usando la hora
// LOCAL del navegador, no UTC (evita el bug de toISOString()
// que puede mostrar el día anterior en ciertas horas).
const obtenerFechaLocalHoy = () => {
  const hoy = new Date()
  const anio = hoy.getFullYear()
  const mes = String(hoy.getMonth() + 1).padStart(2, '0')
  const dia = String(hoy.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

const IncidenciaForm = ({ lotes, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    lote_id: lotes[0]?.id ?? '',
    fecha_reporte: obtenerFechaLocalHoy(),
    dibujado_por: '',
    responsable: '',
    tiempo_resolucion_minutos: '',
    descripcion: '',
    piezas_afectadas: '',
  })

  const [imagenes, setImagenes] = useState([])
  const [previews, setPreviews] = useState([])

  const handleChange = (campo) => (e) => {
    setFormData((prev) => ({ ...prev, [campo]: e.target.value }))
  }

  const handleImagenesChange = (e) => {
    const archivosSeleccionados = Array.from(e.target.files)
    const espacioDisponible = MAX_IMAGENES - imagenes.length
    const archivosAAgregar = archivosSeleccionados.slice(0, espacioDisponible)

    setImagenes((prev) => [...prev, ...archivosAAgregar])
    setPreviews((prev) => [
      ...prev,
      ...archivosAAgregar.map((archivo) => URL.createObjectURL(archivo)),
    ])

    e.target.value = ''
  }

  const quitarImagen = (index) => {
    setImagenes((prev) => prev.filter((_, i) => i !== index))
    setPreviews((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    onSubmit({
      lote_id: formData.lote_id,
      fecha_reporte: formData.fecha_reporte,
      dibujado_por: formData.dibujado_por,
      responsable: formData.responsable,
      tiempo_resolucion_minutos: formData.tiempo_resolucion_minutos
        ? Number(formData.tiempo_resolucion_minutos)
        : null,
      descripcion: formData.descripcion,
      piezas_afectadas: formData.piezas_afectadas
        .split(',')
        .map((p) => p.trim())
        .filter((p) => p.length > 0),
      imagenes,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Lote</label>
          <select
            required
            value={formData.lote_id}
            onChange={handleChange('lote_id')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          >
            {lotes.length === 0 && <option value="">No hay lotes disponibles</option>}
            {lotes.map((lote) => (
              <option key={lote.id} value={lote.id}>{lote.codigo}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Fecha</label>
          <input
            type="date"
            required
            value={formData.fecha_reporte}
            onChange={handleChange('fecha_reporte')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Dibujado (ingeniero)</label>
          <input
            type="text"
            required
            placeholder="Quién hizo el dibujo técnico"
            value={formData.dibujado_por}
            onChange={handleChange('dibujado_por')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Responsable de corregir</label>
          <input
            type="text"
            required
            placeholder="Nombre del ingeniero o programador"
            value={formData.responsable}
            onChange={handleChange('responsable')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">
            Tiempo de resolución (minutos)
          </label>
          <input
            type="number"
            min="0"
            placeholder="126"
            value={formData.tiempo_resolucion_minutos}
            onChange={handleChange('tiempo_resolucion_minutos')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Piezas afectadas</label>
          <input
            type="text"
            placeholder="Separadas por coma: PZ-1027-A, PZ-1028-A..."
            value={formData.piezas_afectadas}
            onChange={handleChange('piezas_afectadas')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">Descripción</label>
        <textarea
          required
          rows={3}
          placeholder="Detalle del problema detectado"
          value={formData.descripcion}
          onChange={handleChange('descripcion')}
          className="w-full bg-slate-950 border border-slate-800 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600 resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">
          Imágenes de evidencia (máximo {MAX_IMAGENES})
        </label>

        <div className="flex flex-wrap gap-3">
          {previews.map((preview, index) => (
            <div key={preview} className="relative">
              <img
                src={preview}
                alt={`Vista previa ${index + 1}`}
                className="w-24 h-24 object-cover rounded-lg border border-slate-800"
              />
              <button
                type="button"
                onClick={() => quitarImagen(index)}
                className="absolute -top-2 -right-2 bg-red-600 hover:bg-red-500 text-white rounded-full p-1 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}

          {imagenes.length < MAX_IMAGENES && (
            <label className="w-24 h-24 flex items-center justify-center border-2 border-dashed border-slate-700 rounded-lg cursor-pointer text-slate-500 hover:border-slate-600 hover:text-slate-400 transition-colors text-xs text-center px-2">
              + Agregar
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImagenesChange}
                className="hidden"
              />
            </label>
          )}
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
          disabled={lotes.length === 0}
          className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          Guardar incidencia
        </button>
      </div>
    </form>
  )
}

export default IncidenciaForm