import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import SinRol from './SinRol'

// Solo con sesión; si se indica `permiso`, además hace falta tenerlo.
// Sin permiso se vuelve al panel (que solo enseña lo que el rol puede ver).
const ProtectedRoute = ({ children, permiso }) => {
  const { session, profile, cargando } = useAuth()

  if (cargando) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Cargando...
      </div>
    )
  }

  if (!session) return <Navigate to="/login" replace />
  if (!profile?.role) return <SinRol />
  if (permiso && !puede(profile.role, permiso)) return <Navigate to="/" replace />

  return children
}

export default ProtectedRoute
