import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// { session, user, profile, cargando, login, logout, recargarPerfil }
// cargando es true hasta tener la sesión Y su perfil (rol)
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider')
  }
  return context
}
