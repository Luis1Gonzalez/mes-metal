// Sesión del usuario demo, guardada en el navegador
export const CLAVE_SESION = 'pp-demo-sesion'

export const leerSesion = () => {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION))
  } catch {
    return null
  }
}
