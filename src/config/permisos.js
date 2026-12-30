// Reglas de permisos de la app, en un único sitio.
//
// IMPORTANTE: esto solo decide qué se MUESTRA. La regla de verdad está en la
// base de datos (RLS y funciones RPC en supabase/migrations), que debe tener
// exactamente estas mismas reglas. Si cambias algo aquí, cámbialo también allí.

export const ROLES = {
  programador: 'Programador',
  jefe_turno: 'Jefe de turno',
  jefe_seccion: 'Jefe de sección',
  jefe_procesos: 'Jefe de procesos',
  operario: 'Operario punzonadora',
  admin: 'Administrador',
}

const OFICINA = ['programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos']
const JEFES = ['jefe_turno', 'jefe_seccion', 'jefe_procesos']

// acción -> roles que pueden hacerla (el admin puede hacer todo)
const REGLAS = {
  // Secciones del panel (y sus rutas)
  'seccion:lotes': OFICINA,
  'seccion:incidencias': OFICINA,
  'seccion:herramientas': OFICINA,
  'seccion:piezas': OFICINA,
  'seccion:chapa': [...OFICINA, 'operario'],
  'seccion:consumibles': ['programador', 'jefe_seccion'], // el resto de la oficina ve la tarjeta bloqueada
  'seccion:paneladora': OFICINA,
  'seccion:usuarios': [],

  // Lotes
  'lote:crear': ['programador', 'jefe_seccion'],
  'lote:eliminar': ['programador', 'jefe_turno', 'jefe_seccion'], // solo pendientes
  'lote:editar_codigo': ['jefe_seccion'], // además, quien lo creó (ver puedeEditarCodigoLote)
  'lote:priorizar': ['jefe_seccion'],
  'lote:tomar': ['programador', 'jefe_seccion'],
  'lote:dejar': ['programador', 'jefe_seccion'], // solo el que lo programa
  'lote:finalizar_programacion': ['programador', 'jefe_seccion'], // el dueño o un involucrado
  'lote:finalizar_ajeno': ['jefe_seccion'], // finalizar un lote que programa otro
  'lote:involucrar': ['programador', 'jefe_seccion'], // solo el que lo programa
  'lote:lanzar': ['programador', 'jefe_turno', 'jefe_seccion'],
  'lote:avanzar_fase': ['jefe_turno', 'jefe_procesos'],
  'lote:deshacer_fase': ['jefe_turno', 'jefe_procesos'],
  'lote:notas': JEFES, // escribir notas sueltas y editarlas
  'lote:ver_notas': OFICINA,
  'lote:archivar': ['jefe_seccion', 'jefe_procesos'],
  'lote:informe_produccion': JEFES,

  // Chapa
  'chapa:gestionar_stock': ['programador', 'jefe_seccion'],
  'chapa:gestionar_retales': ['programador', 'jefe_seccion', 'operario'],

  // Incidencias
  'incidencia:gestionar_ingenieros': ['programador'],

  // Consumibles de oficina
  // Quien entra en la sección lo gestiona todo
  'consumible:solicitar': ['programador', 'jefe_seccion'],
  'consumible:usar': ['programador', 'jefe_seccion'],
  'consumible:gestionar': ['programador', 'jefe_seccion'], // tramitar, recibir y editar el catálogo

  // Usuarios
  'usuarios:asignar_roles': [],
}

export const puede = (rol, accion) => {
  if (!rol) return false
  if (rol === 'admin') return true
  const roles = REGLAS[accion]
  if (!roles) throw new Error(`Acción de permisos desconocida: ${accion}`)
  return roles.includes(rol)
}

// Reglas que dependen también de quién es el usuario respecto al lote
export const esProgramadorDelLote = (lote, userId) => lote.programador_id === userId

export const esInvolucradoEnLote = (lote, userId) => (lote.involucrados ?? []).some((u) => u.id === userId)

export const puedeEditarCodigoLote = (rol, lote, userId) =>
  lote.estado === 'pendiente' && (puede(rol, 'lote:editar_codigo') || lote.creado_por === userId)
