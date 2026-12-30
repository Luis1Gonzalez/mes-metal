import { Clock, LogOut } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import BotonTema from './BotonTema'

// Usuario registrado al que un administrador todavía no ha asignado rol
const SinRol = () => {
  const { profile, user, logout, recargarPerfil } = useAuth()

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-6">
      <BotonTema flotante />
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <Clock className="w-10 h-10 text-amber-400 mx-auto" />
        <h1 className="text-xl font-bold text-slate-50">Pendiente de asignar rol</h1>
        <p className="text-sm text-slate-400">
          Hola{profile?.nombre ? `, ${profile.nombre}` : ''}. Tu cuenta ({user?.email}) está creada, pero un
          administrador tiene que asignarte un rol antes de que puedas usar la aplicación.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={recargarPerfil}
            className="px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors"
          >
            Volver a comprobar
          </button>
          <button
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Salir
          </button>
        </div>
      </div>
    </div>
  )
}

export default SinRol
