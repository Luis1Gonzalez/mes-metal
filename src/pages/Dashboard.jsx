import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Wrench, Package, LogOut, FileStack, Layers } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const Dashboard = () => {
  const navigate = useNavigate()
  const { logout, profile } = useAuth()

  const secciones = [
    {
      nombre: 'Incidencias',
      ruta: '/incidencias',
      icono: AlertTriangle,
      descripcion: 'Gestión de incidencias',
      color: 'from-amber-500 to-orange-600',
    },
    {
      nombre: 'Herramientas',
      ruta: '/herramientas',
      icono: Wrench,
      descripcion: 'Torreta e inventario de punzones y matrices',
      color: 'from-blue-500 to-blue-700',
    },
    {
      nombre: 'Lotes',
      ruta: '/lotes',
      icono: Package,
      descripcion: 'Gestión de lotes de trabajo',
      color: 'from-emerald-500 to-emerald-700',
    },
    {
      nombre: 'Piezas Estándar',
      ruta: '/piezas-estandar',
      icono: FileStack,
      descripcion: 'Piezas frecuentes, planos y programas CNC',
      color: 'from-purple-500 to-purple-700',
    },
    {
      nombre: 'Chapa',
      ruta: '/chapa',
      icono: Layers,
      descripcion: 'Stock de formatos y retales de chapa',
      color: 'from-teal-500 to-teal-700',
    },
  ]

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
              Departamento de Producción
            </p>
            <h1 className="text-3xl font-bold text-white">
              Programación
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {profile?.nombre && (
              <span className="text-sm text-slate-400">{profile.nombre}</span>
            )}

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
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
                  <Icono className="w-6 h-6 text-white" />
                </div>

                <h2 className="text-lg font-semibold text-white mb-1">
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