import { X, FileDown, Pencil, Trash2, Package, FileCode, FileArchive, Download } from 'lucide-react'

const PiezaDetailModal = ({ pieza, onClose, onEditar, onEliminar }) => {
  const abrirArchivo = (url) => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const archivosDisponibles = [
    pieza.plano_url,
    pieza.programa_cnc_url,
    pieza.xml_url,
    pieza.zip_url,
  ].filter(Boolean)

  const descargarTodo = () => {
    // Abrimos cada archivo con un pequeño intervalo entre uno y otro;
    // sin esta pausa, algunos navegadores bloquean las ventanas
    // adicionales por considerarlas spam de popups.
    archivosDisponibles.forEach((url, index) => {
      setTimeout(() => abrirArchivo(url), index * 300)
    })
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full overflow-hidden max-h-[90vh] overflow-y-auto"
      >
        {pieza.imagen_url ? (
          <img
            src={pieza.imagen_url}
            alt={pieza.nombre}
            className="w-full h-48 object-contain bg-white p-3"
          />
        ) : (
          <div className="w-full h-48 flex items-center justify-center bg-slate-950 text-slate-700">
            <Package className="w-10 h-10" />
          </div>
        )}

        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div>
            <p className="text-xs font-mono text-slate-500">{pieza.codigo}</p>
            <h2 className="text-lg font-bold text-slate-50">{pieza.nombre}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Número de CNC</p>
            <p className="text-sm text-slate-50">{pieza.cnc_numero || 'No asignado'}</p>
          </div>

          {archivosDisponibles.length > 1 && (
            <button
              onClick={descargarTodo}
              className="flex items-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Descargar todo ({archivosDisponibles.length} archivos)
            </button>
          )}

          <div className="flex flex-col gap-2">
            {pieza.plano_url ? (
              <button
                onClick={() => abrirArchivo(pieza.plano_url)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <FileDown className="w-4 h-4" />
                Descargar plano
              </button>
            ) : (
              <p className="text-sm text-slate-500">Sin plano adjunto</p>
            )}

            {pieza.programa_cnc_url ? (
              <button
                onClick={() => abrirArchivo(pieza.programa_cnc_url)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <FileDown className="w-4 h-4" />
                Descargar programa CNC
              </button>
            ) : (
              <p className="text-sm text-slate-500">Sin programa adjunto</p>
            )}

            {pieza.xml_url ? (
              <button
                onClick={() => abrirArchivo(pieza.xml_url)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <FileCode className="w-4 h-4" />
                Descargar XML
              </button>
            ) : (
              <p className="text-sm text-slate-500">Sin XML adjunto</p>
            )}

            {pieza.zip_url ? (
              <button
                onClick={() => abrirArchivo(pieza.zip_url)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <FileArchive className="w-4 h-4" />
                Descargar ZIP
              </button>
            ) : (
              <p className="text-sm text-slate-500">Sin ZIP adjunto</p>
            )}
          </div>
        </div>

        <div className="flex justify-between items-center p-6 pt-0">
          <button
            onClick={() => onEliminar(pieza.id)}
            className="flex items-center gap-1.5 text-sm font-medium text-red-400 hover:text-red-300 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Eliminar
          </button>

          <button
            onClick={() => onEditar(pieza)}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-slate-50 transition-colors"
          >
            <Pencil className="w-4 h-4" />
            Editar
          </button>
        </div>
      </div>
    </div>
  )
}

export default PiezaDetailModal