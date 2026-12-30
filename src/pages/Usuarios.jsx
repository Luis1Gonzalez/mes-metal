import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { ROLES } from '../config/permisos'
import { supabase } from '../lib/supabaseClient'
import { fechaLegible, fechaCompleta } from '../utils/fechas'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

// Gestión de usuarios (solo admin): ver quién hay y asignar roles.
// Las reglas (solo admin, no cambiarse a sí mismo) las aplica el servidor.
const Usuarios = () => {
  const { user, profile } = useAuth()
  const [usuarios, setUsuarios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(null) // id del usuario que se está guardando

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.rpc('listar_usuarios')
    if (error) setError(error.message)
    else setUsuarios(data)
    setCargando(false)
  }, [])

  useEffect(() => {
    const cargarInicial = async () => {
      await cargar()
    }
    cargarInicial()
  }, [cargar])

  const cambiarRol = async (usuario, rol) => {
    setGuardando(usuario.id)
    const { error } = await supabase.rpc('asignar_rol', { p_usuario_id: usuario.id, p_rol: rol || null })
    if (error) alert(`No se pudo cambiar el rol: ${error.message}`)
    await cargar()
    setGuardando(null)
  }

  const sinRol = usuarios.filter((u) => !u.role).length

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-slate-50">Usuarios</h1>
            <SemanaActual />
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-400">{profile?.nombre}</span>
            <BotonTema />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {sinRol > 0 && (
          <div className="flex items-center gap-2 mb-5 px-4 py-3 text-sm text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {sinRol === 1 ? 'Hay 1 usuario' : `Hay ${sinRol} usuarios`} esperando a que le asignes un rol.
          </div>
        )}

        {cargando && (
          <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
            <Loader2 className="w-5 h-5 animate-spin" /> Cargando usuarios...
          </div>
        )}
        {error && <p className="text-center text-sm text-red-400 py-16">Error al cargar usuarios: {error}</p>}

        {!cargando && !error && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-800">
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Correo</th>
                  <th className="px-4 py-3 font-medium">Último acceso</th>
                  <th className="px-4 py-3 font-medium">Rol</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => {
                  const esYo = u.id === user?.id
                  return (
                    <tr key={u.id} className="border-b border-slate-800/60 last:border-0">
                      <td className="px-4 py-3 text-slate-50">
                        {u.nombre} {esYo && <span className="text-xs text-slate-500">(tú)</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{u.email}</td>
                      <td className="px-4 py-3 text-slate-400" title={fechaCompleta(u.ultimo_acceso)}>
                        {fechaLegible(u.ultimo_acceso) ?? 'Nunca'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={u.role ?? ''}
                            disabled={esYo || guardando === u.id}
                            title={esYo ? 'No puedes cambiar tu propio rol' : undefined}
                            onChange={(e) => cambiarRol(u, e.target.value)}
                            className={`bg-slate-950 border text-sm rounded-lg px-2 py-1.5 focus:outline-none focus:border-slate-600 disabled:opacity-60 ${
                              u.role ? 'border-slate-800 text-slate-200' : 'border-amber-500/50 text-amber-300'
                            }`}
                          >
                            <option value="">Sin rol (sin acceso)</option>
                            {Object.entries(ROLES).map(([valor, etiqueta]) => (
                              <option key={valor} value={valor}>{etiqueta}</option>
                            ))}
                          </select>
                          {guardando === u.id && <Loader2 className="w-4 h-4 animate-spin text-slate-500" />}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}

export default Usuarios
