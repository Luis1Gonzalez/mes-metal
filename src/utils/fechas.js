// Fechas legibles para la interfaz (zona horaria y formato de España)

// Semana ISO 8601 (la semana empieza en lunes; la 1 es la que contiene el primer jueves)
export const semanaISO = (fecha = new Date()) => {
  const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()))
  const diaSemana = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - diaSemana)
  const inicioAnio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return { semana: Math.ceil(((d - inicioAnio) / 86400000 + 1) / 7), anio: d.getUTCFullYear() }
}

const hora = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

const mismoDia = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

// "hace 5 min", "hace 3 h", "ayer 14:30", "lun 14:30", "5 dic", "5 dic 2025"
export const fechaLegible = (iso, ahora = new Date()) => {
  if (!iso) return null
  const d = new Date(iso)
  const minutos = Math.round((ahora - d) / 60000)

  if (minutos >= 0 && minutos < 1) return 'ahora mismo'
  if (minutos >= 0 && minutos < 60) return `hace ${minutos} min`
  if (mismoDia(d, ahora) && minutos >= 0) return `hace ${Math.round(minutos / 60)} h`

  const ayer = new Date(ahora)
  ayer.setDate(ayer.getDate() - 1)
  if (mismoDia(d, ayer)) return `ayer ${hora(d)}`

  const dias = (ahora - d) / 86400000
  if (dias > 0 && dias < 6) {
    return `${d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')} ${hora(d)}`
  }

  const opciones = { day: 'numeric', month: 'short' }
  if (d.getFullYear() !== ahora.getFullYear()) opciones.year = 'numeric'
  return d.toLocaleDateString('es-ES', opciones).replace('.', '')
}

// Fecha y hora completas para el title (al pasar el ratón)
export const fechaCompleta = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'full', timeStyle: 'short' })
    : null
