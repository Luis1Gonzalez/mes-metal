import { useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { X, Printer } from 'lucide-react'
import { urlApp } from '../../lib/modo'

const ChecklistModal = ({ lote, onClose }) => {
  const urlLanzamiento = urlApp(`/lotes/${lote.id}/lanzar-produccion`)

  // Los sistemas de archivos no permiten "/" en un nombre de archivo,
  // así que lo reemplazamos por "-" para el nombre sugerido del PDF.
  const nombreArchivoSugerido = lote.codigo.replace(/\//g, '-')

  useEffect(() => {
    const tituloOriginal = document.title

    const handleAfterPrint = () => {
      document.title = tituloOriginal
    }

    window.addEventListener('afterprint', handleAfterPrint)

    return () => {
      window.removeEventListener('afterprint', handleAfterPrint)
      document.title = tituloOriginal
    }
  }, [])

  const handleImprimir = () => {
    document.title = nombreArchivoSugerido
    window.print()
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50
                 print:static print:bg-transparent print:p-0 print:block print:z-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full
                   print:border-0 print:rounded-none print:bg-white print:max-w-none"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800 print:hidden">
          <h2 className="text-lg font-bold text-white">Checklist (provisional)</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-8 flex flex-col items-center text-center gap-1">
          <p className="hidden print:block text-lg font-bold text-black mb-3">CHECKLIST LOTES</p>

          <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide">Lote</p>
          <p className="text-xl font-bold text-white print:text-black mb-2">{lote.codigo}</p>

          <p className="text-xs text-slate-500 print:text-black uppercase tracking-wide">Programador</p>
          <p className="text-base font-medium text-white print:text-black mb-4">
            {lote.programador_nombre ?? 'Sin asignar'}
          </p>

          <div className="bg-white p-4 rounded-lg">
            <QRCodeSVG value={urlLanzamiento} size={180} />
          </div>

          <p className="text-xs text-slate-500 print:text-black mt-3 max-w-[220px]">
            Escanea este código para lanzar el lote a producción
          </p>
        </div>

        <div className="flex justify-end p-6 pt-0 print:hidden">
          <button
            onClick={handleImprimir}
            className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg transition-colors"
          >
            <Printer className="w-4 h-4" />
            Descargar PDF
          </button>
        </div>
      </div>
    </div>
  )
}

export default ChecklistModal