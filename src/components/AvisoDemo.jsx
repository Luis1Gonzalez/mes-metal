import { RotateCcw } from 'lucide-react'
import { BACKEND_LOCAL } from '../lib/modo'
import { restaurarDatosEjemplo } from '../lib/backendLocal/cliente'

const AvisoDemo = () => {
  if (!BACKEND_LOCAL) return null

  const handleRestaurar = () => {
    const confirmado = window.confirm(
      '¿Restaurar los datos de ejemplo? Se perderán los cambios que hayas hecho en esta demo.'
    )
    if (!confirmado) return
    restaurarDatosEjemplo()
    window.location.reload()
  }

  return (
    <div className="fixed bottom-3 right-16 z-40 flex items-center gap-3 px-3 py-2 text-xs text-amber-200 print:hidden bg-slate-900/95 border border-amber-600/40 rounded-lg shadow-lg">
      <span>
        <strong className="font-semibold">Versión demo</strong> · los datos se guardan solo en este navegador
      </span>
      <button
        onClick={handleRestaurar}
        className="flex items-center gap-1 text-amber-400 hover:text-amber-300 transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Restaurar
      </button>
    </div>
  )
}

export default AvisoDemo
