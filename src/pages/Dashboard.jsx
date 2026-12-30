import { Link, Navigate, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { puede, ROLES } from '../config/permisos'
import { SECCIONES } from '../config/secciones'
import BotonTema from '../components/BotonTema'

const Dashboard = () => {
  const navigate = useNavigate()
  const { logout, profile } = useAuth()

  const secciones = SECCIONES.filter((s) => puede(profile?.role, s.permiso))

  // Si el rol solo tiene una sección (p. ej. el operario: Chapa), se entra directamente
  if (secciones.length === 1) return <Navigate to={secciones[0].ruta} replace />

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-8 flex items-center justify-between">
          <div>
            <p className="text-slate-400 text-sm font-medium tracking-wide uppercase mb-1">
              Sistema de ejecución de fabricación
            </p>
            <h1 className="text-3xl font-bold text-slate-50">
              MES-metal
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {profile?.nombre && (
              <span className="text-sm text-slate-400">
                {profile.nombre} <span className="text-slate-600">· {ROLES[profile.role]}</span>
              </span>
            )}

            <BotonTema />

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {secciones.map((seccion) => {
            const Icono = seccion.icono
            return (
              <Link
                key={seccion.ruta}
                to={seccion.ruta}
                className="group relative bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all duration-300 hover:-translate-y-1"
              >
                <div
                  className={`w-12 h-12 rounded-xl bg-linear-to-br ${seccion.color} flex items-center justify-center mb-4`}
                >
                  <Icono className="w-6 h-6 text-slate-50" />
                </div>

                <h2 className="text-lg font-semibold text-slate-50 mb-1">
                  {seccion.nombre}
                </h2>
                <p className="text-sm text-slate-400">
                  {seccion.descripcion}
                </p>

                <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/0 group-hover:ring-white/10 transition-all duration-300" />
              </Link>
            )
          })}
        </div>
      </main>
    </div>
  )
}

export default Dashboard