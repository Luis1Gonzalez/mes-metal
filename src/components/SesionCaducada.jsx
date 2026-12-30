import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LogIn, Clock } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { supabase } from '../lib/supabaseClient'
import { EVENTO_SESION_CADUCADA } from '../lib/eventosRed'

const SEGUNDOS = 10
const MARGEN_MS = 5000

// Aviso de sesión caducada: bloquea la pantalla y lleva al inicio de sesión
// de la app a los 10 segundos. Se enciende cuando:
//   - el servidor responde 401 a una petición (evento del fetch central)
//   - llega la hora de caducidad del token y la sesión ya no es válida
//   - se vuelve a la pestaña tras un rato y la sesión ya no es válida
// No renueva la sesión por su cuenta.
const SesionCaducada = () => {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [caducada, setCaducada] = useState(false)
  const [quedan, setQuedan] = useState(SEGUNDOS)

  const enLogin = pathname === '/login'
  const conSesion = Boolean(session)

  const comprobar = useCallback(async () => {
    if (!conSesion) return
    const { data } = await supabase.auth.getSession()
    const vigente = data.session && (!data.session.expires_at || data.session.expires_at * 1000 > Date.now())
    if (!vigente) setCaducada(true)
  }, [conSesion])

  // 401 del servidor
  useEffect(() => {
    const alCaducar = () => conSesion && setCaducada(true)
    window.addEventListener(EVENTO_SESION_CADUCADA, alCaducar)
    return () => window.removeEventListener(EVENTO_SESION_CADUCADA, alCaducar)
  }, [conSesion])

  // Al volver a la pestaña se comprueba al momento
  useEffect(() => {
    const alVolver = () => document.visibilityState === 'visible' && comprobar()
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [comprobar])

  // A la hora de caducidad del token (si se conoce), comprobar
  const expira = session?.expires_at
  useEffect(() => {
    if (!expira) return
    const espera = Math.max(expira * 1000 - Date.now() + MARGEN_MS, 0)
    // setTimeout no admite esperas de más de ~24 días
    if (espera > 2_000_000_000) return
    const t = setTimeout(comprobar, espera)
    return () => clearTimeout(t)
  }, [expira, comprobar])

  const irAlLogin = useCallback(async () => {
    setCaducada(false)
    setQuedan(SEGUNDOS)
    await logout()
    navigate('/login', { replace: true })
  }, [logout, navigate])

  // Cuenta atrás
  useEffect(() => {
    if (!caducada) return
    const t = setTimeout(() => (quedan <= 1 ? irAlLogin() : setQuedan((q) => q - 1)), 1000)
    return () => clearTimeout(t)
  }, [caducada, quedan, irAlLogin])

  if (!caducada || enLogin) return null

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="sesion-caducada-titulo" className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm print:hidden">
      <div className="max-w-sm w-full p-6 text-center bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl">
        <div className="w-12 h-12 mx-auto mb-4 flex items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
          <Clock className="w-6 h-6" />
        </div>
        <h2 id="sesion-caducada-titulo" className="text-lg font-bold text-slate-50">Tu sesión ha caducado</h2>
        <p className="mt-2 text-sm text-slate-400">
          Por seguridad tienes que volver a iniciar sesión. Te llevamos en <span className="font-bold text-slate-200 tabular-nums">{quedan}</span> s.
        </p>
        <button
          onClick={irAlLogin}
          className="mt-5 w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors"
        >
          <LogIn className="w-4 h-4" />
          Iniciar sesión ahora
        </button>
      </div>
    </div>
  )
}

export default SesionCaducada
