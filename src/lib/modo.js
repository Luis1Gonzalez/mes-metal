// Modo de funcionamiento de la app.
//   VITE_BACKEND=local    (por defecto) datos en el navegador, con datos de ejemplo
//   VITE_BACKEND=supabase conecta con Supabase usando VITE_SUPABASE_URL / _PUBLISHABLE_KEY
//   VITE_ROUTER=hash      rutas con # (necesario en GitHub Pages)
export const BACKEND_LOCAL = import.meta.env.VITE_BACKEND !== 'supabase'
export const ROUTER_HASH = import.meta.env.VITE_ROUTER === 'hash'

// URL absoluta a una ruta de la app (para QR y enlaces que salen de la app)
export const urlApp = (ruta) => {
  const base = `${window.location.origin}${import.meta.env.BASE_URL}`.replace(/\/$/, '')
  return ROUTER_HASH ? `${base}/#${ruta}` : `${base}${ruta}`
}
