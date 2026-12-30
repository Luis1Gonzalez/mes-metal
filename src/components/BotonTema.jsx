import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const CLAVE = 'pp-tema'

// Cambia entre tema oscuro y claro y lo recuerda entre visitas.
// El tema inicial lo aplica el script de index.html antes de pintar.
// Va en la cabecera de cada página; con `flotante` se fija en una esquina
// (para pantallas sin cabecera, como el login).
const BotonTema = ({ flotante = false }) => {
  const [claro, setClaro] = useState(() => document.documentElement.classList.contains('tema-claro'))

  const alternar = () => {
    const nuevo = !claro
    document.documentElement.classList.toggle('tema-claro', nuevo)
    localStorage.setItem(CLAVE, nuevo ? 'claro' : 'oscuro')
    setClaro(nuevo)
  }

  const texto = claro ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'

  return (
    <button
      onClick={alternar}
      title={texto}
      aria-label={texto}
      className={`${flotante ? 'fixed top-4 right-4 z-40 shadow-lg' : 'shrink-0'} w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-slate-50 print:hidden transition-colors`}
    >
      {claro ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
    </button>
  )
}

export default BotonTema
