import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { AuthContext } from './authContexto'

// Si la sesión se cierra sin que el usuario pulse "Salir" (token caducado o
// revocado), se deja una marca para que el login lo explique
export const MARCA_SESION_CADUCADA = 'pp-sesion-caducada'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [cargando, setCargando] = useState(true)
  const saliendo = useRef(false)

  const cargarPerfil = useCallback(async (userId) => {
    const { data, error } = await supabase.from('profiles').select('nombre, role').eq('id', userId).single()
    setProfile(error ? null : data)
  }, [])

  useEffect(() => {
    let activo = true

    // No se da por cargado hasta tener también el perfil, para que las rutas
    // protegidas no decidan con un rol que todavía no ha llegado
    const aplicarSesion = async (nuevaSesion) => {
      setSession(nuevaSesion)
      if (nuevaSesion?.user) await cargarPerfil(nuevaSesion.user.id)
      else setProfile(null)
      if (activo) setCargando(false)
    }

    supabase.auth.getSession().then(({ data: { session } }) => aplicarSesion(session))

    const { data: listener } = supabase.auth.onAuthStateChange((evento, nuevaSesion) => {
      // La sesión inicial ya la trae getSession()
      if (evento === 'INITIAL_SESSION') return
      // Al refrescar el token el usuario no cambia: no hace falta recargar el perfil
      if (evento === 'TOKEN_REFRESHED') {
        setSession(nuevaSesion)
        return
      }
      if (evento === 'SIGNED_OUT' && !saliendo.current) {
        sessionStorage.setItem(MARCA_SESION_CADUCADA, '1')
      }
      if (evento === 'SIGNED_IN') saliendo.current = false
      setCargando(true)
      // Fuera del callback: supabase-js no permite llamar a la API dentro de él
      setTimeout(() => aplicarSesion(nuevaSesion), 0)
    })

    return () => {
      activo = false
      listener.subscription.unsubscribe()
    }
  }, [cargarPerfil])

  const login = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error }
  }

  const logout = async () => {
    saliendo.current = true
    await supabase.auth.signOut()
  }

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    cargando,
    login,
    logout,
    recargarPerfil: () => session?.user && cargarPerfil(session.user.id),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
