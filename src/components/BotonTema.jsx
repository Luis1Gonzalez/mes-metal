import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const CLAVE = 'pp-tema'

// Cambia entre tema oscuro y claro y lo recuerda entre visitas.
// El tema inicial lo aplica el script de index.html antes de pintar.
const BotonTema = () => {
  const [claro, setClaro] = useState(() => document.documentElement.classList.contains('tema-claro'))

  const alternar = () => {
    const nuevo = !claro
    document.documentElement.classList.toggle('tema-claro', nuevo)
    localStorage.setItem(CLAVE, nuevo ? 'claro' : 'oscuro')
    setClaro(nuevo)
  }

  return (
    <button
      onClick={alternar}
      title={claro ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}
      aria-label={claro ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}
      className="fixed bottom-3 right-3 z-40 w-10 h-10 flex items-center justify-center rounded-full bg-slate-900 border border-slate-700 text-slate-300 hover:text-slate-50 shadow-lg print:hidden transition-colors"
    >
      {claro ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
    </button>
  )
}

export default BotonTema
