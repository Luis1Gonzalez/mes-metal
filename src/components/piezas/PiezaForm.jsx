import { useState } from 'react'
import { FileText, Image as ImageIcon, FileCode, FileArchive } from 'lucide-react'

const PiezaForm = ({ piezaInicial, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    codigo: piezaInicial?.codigo ?? '',
    nombre: piezaInicial?.nombre ?? '',
    cnc_numero: piezaInicial?.cnc_numero ?? '',
  })
  const [archivoPlano, setArchivoPlano] = useState(null)
  const [archivoPrograma, setArchivoPrograma] = useState(null)
  const [archivoImagen, setArchivoImagen] = useState(null)
  const [archivoXml, setArchivoXml] = useState(null)
  const [archivoZip, setArchivoZip] = useState(null)
  const [previewImagen, setPreviewImagen] = useState(piezaInicial?.imagen_url ?? null)
  const [guardando, setGuardando] = useState(false)

  const handleChange = (campo) => (e) => {
    setFormData((prev) => ({ ...prev, [campo]: e.target.value }))
  }

  const handleImagenChange = (e) => {
    const archivo = e.target.files[0] ?? null
    setArchivoImagen(archivo)
    if (archivo) {
      setPreviewImagen(URL.createObjectURL(archivo))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setGuardando(true)
    await onSubmit({ ...formData, archivoPlano, archivoPrograma, archivoImagen, archivoXml, archivoZip })
    setGuardando(false)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">Imagen de la pieza</label>
        <div className="flex items-center gap-4">
          {previewImagen ? (
            <img
              src={previewImagen}
              alt="Vista previa"
              className="w-24 h-24 object-contain bg-white rounded-lg border border-slate-800 p-1.5"
            />
          ) : (
            <div className="w-24 h-24 flex items-center justify-center rounded-lg border border-dashed border-slate-700 text-slate-600">
              <ImageIcon className="w-6 h-6" />
            </div>
          )}

          <label className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-300 bg-slate-950 border border-dashed border-slate-700 hover:border-slate-600 rounded-lg cursor-pointer transition-colors">
            <ImageIcon className="w-4 h-4" />
            {archivoImagen ? archivoImagen.name : 'Seleccionar imagen'}
            <input
              type="file"
              accept="image/*"
              onChange={handleImagenChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Código</label>
          <input
            type="text"
            required
            placeholder="SFRS00004771"
            value={formData.codigo}
            onChange={handleChange('codigo')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Nombre</label>
          <input
            type="text"
            required
            placeholder="GALGA DCHA 1250mm"
            value={formData.nombre}
            onChange={handleChange('nombre')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Número de CNC</label>
          <input
            type="text"
            placeholder="00028908"
            value={formData.cnc_numero}
            onChange={handleChange('cnc_numero')}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">
            Plano (PDF) {piezaInicial?.plano_url && <span className="text-slate-500">— ya tiene uno cargado</span>}
          </label>
          <label className="flex items-center gap-2 w-full bg-slate-950 border border-dashed border-slate-700 hover:border-slate-600 text-sm text-slate-400 rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">{archivoPlano ? archivoPlano.name : 'Seleccionar PDF'}</span>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setArchivoPlano(e.target.files[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">
            Programa CNC (PDF) {piezaInicial?.programa_cnc_url && <span className="text-slate-500">— ya tiene uno cargado</span>}
          </label>
          <label className="flex items-center gap-2 w-full bg-slate-950 border border-dashed border-slate-700 hover:border-slate-600 text-sm text-slate-400 rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">{archivoPrograma ? archivoPrograma.name : 'Seleccionar PDF'}</span>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setArchivoPrograma(e.target.files[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">
            Archivo XML {piezaInicial?.xml_url && <span className="text-slate-500">— ya tiene uno cargado</span>}
          </label>
          <label className="flex items-center gap-2 w-full bg-slate-950 border border-dashed border-slate-700 hover:border-slate-600 text-sm text-slate-400 rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
            <FileCode className="w-4 h-4 shrink-0" />
            <span className="truncate">{archivoXml ? archivoXml.name : 'Seleccionar XML'}</span>
            <input
              type="file"
              accept=".xml,text/xml,application/xml"
              onChange={(e) => setArchivoXml(e.target.files[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">
            Archivo ZIP {piezaInicial?.zip_url && <span className="text-slate-500">— ya tiene uno cargado</span>}
          </label>
          <label className="flex items-center gap-2 w-full bg-slate-950 border border-dashed border-slate-700 hover:border-slate-600 text-sm text-slate-400 rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
            <FileArchive className="w-4 h-4 shrink-0" />
            <span className="truncate">{archivoZip ? archivoZip.name : 'Seleccionar ZIP'}</span>
            <input
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              onChange={(e) => setArchivoZip(e.target.files[0] ?? null)}
              className="hidden"
            />
          </label>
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
          disabled={guardando}
          className="px-5 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 rounded-lg transition-colors"
        >
          {guardando ? 'Guardando...' : 'Guardar'}
        </button>
      </div>
    </form>
  )
}

export default PiezaForm