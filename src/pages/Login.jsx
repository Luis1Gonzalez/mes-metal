import { useState } from 'react'
import { MARCA_SESION_CADUCADA } from '../context/AuthProvider'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContexto'
import { BACKEND_LOCAL } from '../lib/modo'
import { USUARIOS_DEMO, PASSWORD_DEMO } from '../lib/backendLocal/cliente'
import { ROLES } from '../config/permisos'
import BotonTema from '../components/BotonTema'

const Login = () => {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  // Aviso si se llegó aquí porque la sesión caducó (se muestra una sola vez)
  const [sesionCaducada] = useState(() => {
    const marca = sessionStorage.getItem(MARCA_SESION_CADUCADA)
    sessionStorage.removeItem(MARCA_SESION_CADUCADA)
    return Boolean(marca)
  })
  const [cargando, setCargando] = useState(false)

  const entrar = async (correo, clave) => {
    setCargando(true)
    setError(null)

    const { error } = await login(correo, clave)

    setCargando(false)

    if (error) {
      setError('Correo o contraseña incorrectos.')
      return
    }

    navigate('/')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    entrar(email, password)
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row items-center justify-center gap-6 px-6 py-10">
      <BotonTema flotante />
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5">
        <div>
          <p className="text-slate-400 text-sm font-medium tracking-wide uppercase mb-1">
            Sistema de ejecución de fabricación
          </p>
          <h1 className="text-2xl font-bold text-slate-50">MES-metal</h1>
        </div>

        {sesionCaducada && (
          <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            Tu sesión ha caducado. Vuelve a entrar para seguir.
          </p>
        )}

        <div>
          <label htmlFor="login-correo" className="block text-sm font-medium text-slate-300 mb-1.5">Correo</label>
          <input
            id="login-correo"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        <div>
          <label htmlFor="login-clave" className="block text-sm font-medium text-slate-300 mb-1.5">Contraseña</label>
          <input
            id="login-clave"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-600"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={cargando}
          className="w-full py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 rounded-lg transition-colors"
        >
          {cargando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>

      {BACKEND_LOCAL && (
        <div className="w-full max-w-sm bg-slate-900 border border-amber-600/30 rounded-2xl p-6 space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-50">Probar la demo</h2>
            <p className="text-xs text-slate-400 mt-1">
              Entra con uno de estos perfiles para ver qué puede hacer cada puesto.
              Contraseña de todos: <span className="font-mono text-slate-300">{PASSWORD_DEMO}</span>
            </p>
          </div>

          {USUARIOS_DEMO.map((u) => (
            <button
              key={u.id}
              type="button"
              disabled={cargando}
              onClick={() => entrar(u.email, PASSWORD_DEMO)}
              className="w-full text-left px-4 py-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-lg transition-colors disabled:opacity-50"
            >
              <p className="text-sm font-semibold text-slate-50">
                {u.nombre} <span className="font-normal text-amber-400">· {ROLES[u.role] ?? u.role}</span>
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{u.descripcion}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default Login