import { useState } from 'react'
import { X, Settings2 } from 'lucide-react'

const MAX_IMAGENES = 2

// Fecha de HOY (YYYY-MM-DD) en hora LOCAL, no UTC: toISOString() puede dar
// el día anterior a ciertas horas.
const obtenerFechaLocalHoy = () => {
  const hoy = new Date()
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
}

const campo =
  'w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600'
const etiqueta = 'block text-sm font-medium text-slate-300 mb-1.5'

// Selector de ingeniero del catálogo. Los desactivados solo aparecen si ya
// estaban elegidos (al editar una incidencia antigua).
const SelectorIngeniero = ({ id, valor, ingenieros, onChange }) => (
  <select id={id} required value={valor} onChange={onChange} className={campo}>
    <option value="" disabled>
      {ingenieros.length === 0 ? 'No hay ingenieros en el catálogo' : 'Elige un ingeniero'}
    </option>
    {ingenieros
      .filter((i) => i.activo || i.id === valor)
      .map((i) => (
        <option key={i.id} value={i.id}>
          {i.nombre}
          {!i.activo ? ' (inactivo)' : ''}
        </option>
      ))}
  </select>
)

// Alta y edición de incidencias. Al editar se conservan las imágenes que ya
// tenía (se pueden quitar) y se pueden añadir hasta completar el máximo.
const IncidenciaForm = ({
  lotes, ingenieros, incidenciaInicial = null, loteInicial = null,
  onGestionarIngenieros, onSubmit, onCancel,
}) => {
  const editando = incidenciaInicial != null
  const [formData, setFormData] = useState({
    lote_id: incidenciaInicial?.lote_id ?? loteInicial ?? lotes[0]?.id ?? '',
    fecha_reporte: incidenciaInicial?.fecha_reporte?.slice(0, 10) ?? obtenerFechaLocalHoy(),
    dibujado_por_id: incidenciaInicial?.dibujado_por_id ?? '',
    responsable_id: incidenciaInicial?.responsable_id ?? '',
    tiempo_resolucion_minutos: incidenciaInicial?.tiempo_resolucion_minutos ?? '',
    descripcion: incidenciaInicial?.descripcion ?? '',
    piezas_afectadas: incidenciaInicial?.piezas_afectadas?.join(', ') ?? '',
  })
  const [imagenesExistentes, setImagenesExistentes] = useState(incidenciaInicial?.imagenes_urls ?? [])
  const [imagenesNuevas, setImagenesNuevas] = useState([]) // { archivo, preview }

  const totalImagenes = imagenesExistentes.length + imagenesNuevas.length

  const handleChange = (nombre) => (e) => setFormData((prev) => ({ ...prev, [nombre]: e.target.value }))

  const anadirImagenes = (archivos) => {
    const caben = archivos.filter((a) => a.type.startsWith('image/')).slice(0, MAX_IMAGENES - totalImagenes)
    if (caben.length === 0) return
    setImagenesNuevas((prev) => [...prev, ...caben.map((archivo) => ({ archivo, preview: URL.createObjectURL(archivo) }))])
  }

  const handleImagenesChange = (e) => {
    anadirImagenes(Array.from(e.target.files))
    e.target.value = ''
  }

  // Pegar imágenes del portapapeles (Ctrl+V) en cualquier parte del formulario.
  // Si lo pegado es solo texto, se deja que llegue al campo como siempre.
  const handlePegar = (e) => {
    const archivos = Array.from(e.clipboardData?.files ?? []).filter((a) => a.type.startsWith('image/'))
    if (archivos.length === 0) return
    e.preventDefault()
    // Las capturas llegan como "image.png": se les da un nombre único
    anadirImagenes(archivos.map((a, i) => new File([a], `captura-${Date.now()}-${i}.${a.type.split('/')[1] || 'png'}`, { type: a.type })))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit({
      datos: {
        lote_id: formData.lote_id,
        fecha_reporte: formData.fecha_reporte,
        dibujado_por_id: formData.dibujado_por_id,
        responsable_id: formData.responsable_id,
        tiempo_resolucion_minutos:
          formData.tiempo_resolucion_minutos === '' ? null : Number(formData.tiempo_resolucion_minutos),
        descripcion: formData.descripcion.trim(),
        piezas_afectadas: formData.piezas_afectadas
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p.length > 0),
      },
      imagenesExistentes,
      archivosNuevos: imagenesNuevas.map((i) => i.archivo),
    })
  }

  return (
    <form onSubmit={handleSubmit} onPaste={handlePegar} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <h2 className="text-lg font-bold text-slate-50">{editando ? 'Editar incidencia' : 'Nueva incidencia'}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className={etiqueta} htmlFor="inc-lote">Lote</label>
          <select id="inc-lote" required value={formData.lote_id} onChange={handleChange('lote_id')} className={campo}>
            {lotes.length === 0 && <option value="">No hay lotes disponibles</option>}
            {lotes.map((lote) => (
              <option key={lote.id} value={lote.id}>{lote.codigo}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={etiqueta} htmlFor="inc-fecha">Fecha</label>
          <input id="inc-fecha" type="date" required value={formData.fecha_reporte} onChange={handleChange('fecha_reporte')} className={campo} />
        </div>

        <div>
          <label className={etiqueta} htmlFor="inc-dibujado">Dibujado por</label>
          <SelectorIngeniero id="inc-dibujado" valor={formData.dibujado_por_id} ingenieros={ingenieros} onChange={handleChange('dibujado_por_id')} />
        </div>

        <div>
          <label className={etiqueta} htmlFor="inc-responsable">Responsable de corregir</label>
          <SelectorIngeniero id="inc-responsable" valor={formData.responsable_id} ingenieros={ingenieros} onChange={handleChange('responsable_id')} />
        </div>

        {onGestionarIngenieros && (
          <div className="sm:col-span-2 -mt-3">
            <button
              type="button"
              onClick={onGestionarIngenieros}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-50 transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" /> Gestionar el catálogo de ingenieros
            </button>
          </div>
        )}

        <div>
          <label className={etiqueta} htmlFor="inc-tiempo">Tiempo de resolución (minutos)</label>
          <input
            id="inc-tiempo"
            type="number"
            min="0"
            placeholder="Sin resolver"
            value={formData.tiempo_resolucion_minutos}
            onChange={handleChange('tiempo_resolucion_minutos')}
            className={campo}
          />
        </div>

        <div>
          <label className={etiqueta} htmlFor="inc-piezas">Piezas afectadas</label>
          <input
            id="inc-piezas"
            type="text"
            placeholder="Separadas por coma: PZ-1027-A, ..."
            value={formData.piezas_afectadas}
            onChange={handleChange('piezas_afectadas')}
            className={campo}
          />
        </div>
      </div>

      <div>
        <label className={etiqueta} htmlFor="inc-descripcion">Descripción</label>
        <textarea
          id="inc-descripcion"
          required
          rows={3}
          placeholder="Detalle del problema detectado"
          value={formData.descripcion}
          onChange={handleChange('descripcion')}
          className={`${campo} resize-none`}
        />
      </div>

      <div>
        <p className={etiqueta}>
          Imágenes de evidencia (máximo {MAX_IMAGENES})
          <span className="font-normal text-slate-500"> · también puedes pegarlas con Ctrl+V</span>
        </p>
        <div className="flex flex-wrap gap-3">
          {imagenesExistentes.map((url) => (
            <div key={url} className="relative">
              <img src={url} alt="Imagen adjunta" className="box-border w-24 h-24 object-cover rounded-lg border border-slate-800" />
              <button
                type="button"
                title="Quitar imagen"
                onClick={() => setImagenesExistentes((prev) => prev.filter((u) => u !== url))}
                className="absolute -top-2 -right-2 bg-red-600 hover:bg-red-500 text-white rounded-full p-1 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {imagenesNuevas.map(({ preview }, index) => (
            <div key={preview} className="relative">
              <img src={preview} alt={`Nueva imagen ${index + 1}`} className="box-border w-24 h-24 object-cover rounded-lg border border-amber-600/50" />
              <button
                type="button"
                title="Quitar imagen"
                onClick={() => setImagenesNuevas((prev) => prev.filter((_, i) => i !== index))}
                className="absolute -top-2 -right-2 bg-red-600 hover:bg-red-500 text-white rounded-full p-1 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}

          {totalImagenes < MAX_IMAGENES && (
            <label className="w-24 h-24 flex items-center justify-center border-2 border-dashed border-slate-700 rounded-lg cursor-pointer text-slate-500 hover:border-slate-600 hover:text-slate-400 transition-colors text-xs text-center px-2">
              + Agregar
              <input type="file" accept="image/*" multiple onChange={handleImagenesChange} className="hidden" />
            </label>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors">
          Cancelar
        </button>
        <button
          type="submit"
          disabled={lotes.length === 0}
          className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          {editando ? 'Guardar cambios' : 'Guardar incidencia'}
        </button>
      </div>
    </form>
  )
}

export default IncidenciaForm
