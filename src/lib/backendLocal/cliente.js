// Cliente que imita a supabase-js pero guarda todo en el navegador.
// Se usa en desarrollo y en la demo pública (GitHub Pages).
import { desde } from './consulta'
import { crearStorage } from './archivos'
import { USUARIOS_DEMO, PASSWORD_DEMO } from './datosEjemplo'
import { restaurarDatosEjemplo, tabla, guardar } from './baseDatos'
import { CLAVE_SESION, leerSesion } from './sesion'
import { ejecutarRpc } from './rpc'
import { crearCanal } from './realtime'

const oyentes = new Set()
const RETARDO_MS = 120

const notificar = (evento, sesion) => {
  oyentes.forEach((fn) => fn(evento, sesion))
}

const auth = {
  getSession: async () => ({ data: { session: leerSesion() }, error: null }),

  onAuthStateChange: (fn) => {
    oyentes.add(fn)
    return { data: { subscription: { unsubscribe: () => oyentes.delete(fn) } } }
  },

  signInWithPassword: async ({ email, password }) => {
    const usuario = USUARIOS_DEMO.find(
      (u) => u.email === String(email).trim().toLowerCase() && password === PASSWORD_DEMO
    )
    if (!usuario) {
      return { data: { session: null }, error: { message: 'Invalid login credentials' } }
    }
    const sesion = { user: { id: usuario.id, email: usuario.email }, access_token: 'demo' }
    const perfil = tabla('profiles').find((p) => p.id === usuario.id)
    if (perfil) {
      perfil.ultimo_acceso = new Date().toISOString()
      guardar()
    }
    localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion))
    notificar('SIGNED_IN', sesion)
    return { data: { session: sesion }, error: null }
  },

  signOut: async () => {
    localStorage.removeItem(CLAVE_SESION)
    notificar('SIGNED_OUT', null)
    return { error: null }
  },
}

export const crearClienteLocal = () => ({
  from: desde,
  rpc: (nombre, parametros) =>
    new Promise((resolve) => setTimeout(() => resolve(ejecutarRpc(nombre, parametros)), RETARDO_MS)),
  storage: crearStorage(),
  auth,
  realtime: { setAuth: () => {} },
  channel: () => crearCanal(),
  removeChannel: (canal) => canal.unsubscribe(),
})

export { USUARIOS_DEMO, PASSWORD_DEMO, restaurarDatosEjemplo }
