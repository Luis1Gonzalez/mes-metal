// Eventos globales de red, lanzados desde el fetch central de la app
// (el que usa el cliente de Supabase). Los escuchan los avisos de la interfaz.
//   'red:sin-conexion'   una petición no llegó al servidor (fallo de red)
//   'red:conexion-ok'    una petición volvió a llegar
//   'sesion:caducada'    el servidor respondió 401 a una petición de datos

export const EVENTO_SIN_CONEXION = 'red:sin-conexion'
export const EVENTO_CONEXION_OK = 'red:conexion-ok'
export const EVENTO_SESION_CADUCADA = 'sesion:caducada'

const emitir = (nombre) => window.dispatchEvent(new Event(nombre))

export const avisarSinConexion = () => emitir(EVENTO_SIN_CONEXION)
export const avisarSesionCaducada = () => emitir(EVENTO_SESION_CADUCADA)

// fetch que avisa de los fallos de red y de las respuestas 401
export const fetchVigilado = async (entrada, opciones) => {
  let respuesta
  try {
    respuesta = await fetch(entrada, opciones)
  } catch (err) {
    // Una cancelación voluntaria no es un fallo de red
    if (err?.name !== 'AbortError') emitir(EVENTO_SIN_CONEXION)
    throw err
  }
  emitir(EVENTO_CONEXION_OK)

  // 401 en datos o funciones = token caducado o revocado. Los de /auth/ son
  // de iniciar sesión (contraseña mal, etc.) y los gestiona su pantalla.
  const url = typeof entrada === 'string' ? entrada : entrada?.url ?? ''
  if (respuesta.status === 401 && !url.includes('/auth/v1/')) emitir(EVENTO_SESION_CADUCADA)
  return respuesta
}
