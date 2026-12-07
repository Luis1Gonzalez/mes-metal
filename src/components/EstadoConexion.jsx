import { useEffect, useState } from 'react'
import { WifiOff, ServerCrash } from 'lucide-react'
import { BACKEND_LOCAL } from '../lib/modo'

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
// En el modo local (demo) no hay servidor: solo se vigila la red.
const EstadoConexion = () => {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine)
  const [servidorOk, setServidorOk] = useState(true)

  useEffect(() => {
    const alCambiar = () => setEnLinea(navigator.onLine)
    window.addEventListener('online', alCambiar)
    window.addEventListener('offline', alCambiar)
    return () => {
      window.removeEventListener('online', alCambiar)
      window.removeEventListener('offline', alCambiar)
    }
  }, [])

  useEffect(() => {
    if (BACKEND_LOCAL || !enLinea) return
    let activo = true
    const comprobar = async () => {
      const ok = await servidorResponde()
      if (activo) setServidorOk(ok)
    }
    comprobar()
    const intervalo = setInterval(comprobar, INTERVALO_MS)
    return () => {
      activo = false
      clearInterval(intervalo)
    }
  }, [enLinea])

  if (enLinea && servidorOk) return null

  const sinRed = !enLinea
  return (
    <div
      role="alert"
      className="fixed top-0 inset-x-0 z-[60] flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 shadow-lg print:hidden"
    >
      {sinRed ? <WifiOff className="w-4 h-4" /> : <ServerCrash className="w-4 h-4" />}
      {sinRed
        ? 'Sin conexión a internet. Los cambios no se guardarán hasta que vuelva.'
        : 'No hay conexión con el servidor. Reintentando cada 30 segundos...'}
    </div>
  )
}

export default EstadoConexion
