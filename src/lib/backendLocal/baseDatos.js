// Base de datos en el navegador (localStorage) con datos de ejemplo.
import { crearDatosEjemplo } from './datosEjemplo'
import { borrarTodosLosArchivos } from './archivos'

// Cambiar la versión cuando cambien los datos de ejemplo, para que se recarguen
const CLAVE = 'pp-demo-db-v15'
const CLAVES_ANTIGUAS = Array.from({ length: 14 }, (_, i) => `pp-demo-db-v${i + 1}`)

let tablas = null

const cargar = () => {
  if (tablas) return tablas
  CLAVES_ANTIGUAS.forEach((k) => localStorage.removeItem(k))
  try {
    tablas = JSON.parse(localStorage.getItem(CLAVE))
  } catch {
    tablas = null
  }
  if (!tablas) {
    tablas = crearDatosEjemplo()
    guardar()
  }
  return tablas
}

export const guardar = () => {
  localStorage.setItem(CLAVE, JSON.stringify(tablas))
}

export const tabla = (nombre) => {
  const t = cargar()
  if (!t[nombre]) t[nombre] = []
  return t[nombre]
}

export const reemplazarTabla = (nombre, filas) => {
  cargar()[nombre] = filas
}

export const restaurarDatosEjemplo = () => {
  borrarTodosLosArchivos()
  tablas = crearDatosEjemplo()
  guardar()
}

// Relaciones para los "embeds" del select: tabla -> { tablaRelacionada: columnaFK }
export const RELACIONES = {
  incidencias: { lotes: 'lote_id', profiles: 'reportado_por' },
  lote_fases_historial: { lotes: 'lote_id', profiles: 'cambiado_por' },
  lotes: { profiles: 'creado_por' },
  lote_involucrados: { lotes: 'lote_id', profiles: 'usuario_id' },
  lote_notas: { lotes: 'lote_id', profiles: 'autor_id' },
  torreta_posiciones: { herramientas: 'herramienta_id' },
  peticiones_consumible: { consumibles: 'consumible_id' },
}

// No se puede borrar una fila de la clave si otra la apunta (FK on delete restrict)
export const RESTRINGIR_BORRADO = {
  ingenieros: [['incidencias', 'dibujado_por_id'], ['incidencias', 'responsable_id']],
}

// Valores únicos sin distinguir mayúsculas ni espacios (índices únicos)
export const UNICOS = {
  ingenieros: ['nombre'],
}

// Columnas que un update no puede cambiar (triggers de la base de datos)
export const INMUTABLES = {
  incidencias: ['reportado_por', 'created_at'],
  consumibles: ['stock', 'unidad'], // el stock solo cambia con las funciones; la unidad no se cambia
}

// Al borrar una fila de la clave, estas columnas que la apuntan pasan a null
export const PONER_A_NULL = {
  herramientas: [['torreta_posiciones', 'herramienta_id']],
}

// Borrados en cascada: al borrar una fila de la clave, se borran las filas hijas
export const CASCADAS = {
  lotes: [
    ['incidencias', 'lote_id'],
    ['lote_fases_historial', 'lote_id'],
    ['lote_involucrados', 'lote_id'],
    ['lote_notas', 'lote_id'],
  ],
  consumibles: [['peticiones_consumible', 'consumible_id']],
}

// Valores por defecto al insertar (como los DEFAULT de Postgres)
export const valoresPorDefecto = (nombreTabla) => {
  const ahora = new Date().toISOString()
  const comunes = { id: crypto.randomUUID(), created_at: ahora }

  switch (nombreTabla) {
    case 'lotes':
      return {
        ...comunes, estado: 'pendiente', programador_id: null, fecha_inicio_programacion: null,
        fecha_finalizacion: null, fecha_completado: null, puesto: null, escaneo_url: null,
        fase_actual: null, archivado: false,
      }
    case 'lote_fases_historial':
      return { ...comunes, fecha_cambio: ahora }
    case 'incidencias':
      return { ...comunes, piezas_afectadas: [], imagenes_urls: [] }
    case 'ingenieros':
      return { ...comunes, activo: true }
    case 'chapas_retales': {
      const max = tabla('chapas_retales').reduce((m, r) => {
        const n = Number(String(r.codigo ?? '').replace(/\D/g, ''))
        return Number.isNaN(n) ? m : Math.max(m, n)
      }, 0)
      return { ...comunes, codigo: `RET-${String(max + 1).padStart(4, '0')}` }
    }
    default:
      return comunes
  }
}
