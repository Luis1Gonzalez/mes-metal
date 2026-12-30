import { useCallback, useEffect, useState } from 'react'
import { WifiOff, ServerCrash, RefreshCw } from 'lucide-react'
import { BACKEND_LOCAL } from '../lib/modo'
import { EVENTO_SIN_CONEXION, EVENTO_CONEXION_OK } from '../lib/eventosRed'

const INTERVALO_MS = 30000

// Comprueba que el servidor de Supabase responde (no hace falta sesión)
const servidorResponde = async () => {
  try {
    const respuesta = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      cache: 'no-store',
    })
    return respuesta.ok
  } catch {
    return false
  }
}

// Barra de aviso cuando no hay internet o el servidor no responde.
// Se enciende con el evento global que lanza el fetch central al fallar una
// petición (o si el navegador pierde la red) y se quita sola en cuanto una
// petición vuelve a llegar. Mientras está, se reintenta cada 30 s.
// En el modo local (demo) no hay servidor: solo se vigila la red.
const EstadoConexion = () => {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine)
  const [servidorOk, setServidorOk] = useState(true)
  const [reintentando, setReintentando] = useState(false)

  useEffect(() => {
    const alCambiar = () => setEnLinea(navigator.onLine)
    const sinConexion = () => setServidorOk(false)
    const conexionOk = () => setServidorOk(true)
    window.addEventListener('online', alCambiar)
    window.addEventListener('offline', alCambiar)
    window.addEventListener(EVENTO_SIN_CONEXION, sinConexion)
    window.addEventListener(EVENTO_CONEXION_OK, conexionOk)
    return () => {
      window.removeEventListener('online', alCambiar)
      window.removeEventListener('offline', alCambiar)
      window.removeEventListener(EVENTO_SIN_CONEXION, sinConexion)
      window.removeEventListener(EVENTO_CONEXION_OK, conexionOk)
    }
  }, [])

  const reintentar = useCallback(async () => {
    setReintentando(true)
    setEnLinea(navigator.onLine)
    if (!BACKEND_LOCAL && navigator.onLine) setServidorOk(await servidorResponde())
    setReintentando(false)
  }, [])

  // Reintento automático solo mientras se muestra el aviso
  const visible = !enLinea || !servidorOk
  useEffect(() => {
    if (!visible) return
    const intervalo = setInterval(reintentar, INTERVALO_MS)
    return () => clearInterval(intervalo)
  }, [visible, reintentar])

  if (!visible) return null

  const sinRed = !enLinea
  return (
    <div
      role="alert"
      className="fixed top-0 inset-x-0 z-[60] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-sm font-medium text-white bg-red-600 shadow-lg print:hidden"
    >
      <span className="flex items-center gap-2">
        {sinRed ? <WifiOff className="w-4 h-4" /> : <ServerCrash className="w-4 h-4" />}
        {sinRed
          ? 'Sin conexión a internet. Los cambios no se guardarán hasta que vuelva.'
          : 'Sin conexión con el servidor. Los cambios no se guardarán hasta que vuelva.'}
      </span>
      <button
        onClick={reintentar}
        disabled={reintentando}
        className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-white/15 hover:bg-white/25 disabled:opacity-60 rounded-md transition-colors"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${reintentando ? 'animate-spin' : ''}`} />
        Reintentar
      </button>
    </div>
  )
}

export default EstadoConexion
