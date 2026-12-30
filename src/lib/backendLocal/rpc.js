// Versión en el navegador de las funciones RPC de supabase/migrations.
// Mismas reglas (puede() de permisos.js = las de la base de datos) y mismos
// mensajes de error. Si cambias una función SQL, cambia también la de aquí.
import { tabla, reemplazarTabla, guardar, valoresPorDefecto } from './baseDatos'
import { leerSesion } from './sesion'
import { puede } from '../../config/permisos'
import { prefijoCodigoLote, siguienteCodigoLote } from '../../utils/codigoLote'
import { USUARIOS_DEMO } from './datosEjemplo'
import { emitir } from './realtime'

const TOTAL_PUESTOS = 27
const ROLES_VALIDOS = ['programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos', 'operario', 'admin']

class ErrorRpc extends Error {
  constructor(mensaje, codigo = 'P0001') {
    super(mensaje)
    this.code = codigo
  }
}

const usuarioActual = () => {
  const sesion = leerSesion()
  if (!sesion) throw new ErrorRpc('Necesitas iniciar sesión.', '42501')
  const perfil = tabla('profiles').find((p) => p.id === sesion.user.id)
  return { id: sesion.user.id, rol: perfil?.role ?? null }
}

const exigir = (accion, texto) => {
  const usuario = usuarioActual()
  if (!puede(usuario.rol, accion)) throw new ErrorRpc(`Tu rol no permite ${texto}.`, '42501')
  return usuario
}

const buscarLote = (id) => {
  const lote = tabla('lotes').find((l) => l.id === id)
  if (!lote) throw new ErrorRpc('El lote no existe.', 'P0002')
  return lote
}

// Fases del proceso, en orden (sin las antiguas que ya no forman parte de él)
const nombresFases = () =>
  [...tabla('fases_produccion')].filter((f) => f.en_proceso !== false).sort((a, b) => a.orden - b.orden).map((f) => f.nombre)

// Siguiente fase del proceso; desde una fase antigua, la primera con mayor orden
const faseSiguiente = (fase) => {
  const todas = [...tabla('fases_produccion')].sort((a, b) => a.orden - b.orden)
  const orden = todas.find((f) => f.nombre === fase)?.orden ?? 0
  return todas.find((f) => f.en_proceso !== false && f.orden > orden)?.nombre ?? null
}

// Historial en orden cronológico (a igual fecha, por orden de inserción)
const historialDe = (loteId) =>
  tabla('lote_fases_historial')
    .filter((h) => h.lote_id === loteId)
    .sort((a, b) => a.fecha_cambio.localeCompare(b.fecha_cambio))

const registrarFase = (loteId, fase, usuarioId) => {
  tabla('lote_fases_historial').push({
    id: crypto.randomUUID(),
    lote_id: loteId,
    fase,
    fecha_cambio: new Date().toISOString(),
    cambiado_por: usuarioId,
  })
}

const primerPuestoLibre = () => {
  const ocupados = new Set(tabla('lotes').map((l) => l.puesto).filter((p) => p != null))
  for (let p = 1; p <= TOTAL_PUESTOS; p++) if (!ocupados.has(p)) return p
  return null
}

const copia = (v) => JSON.parse(JSON.stringify(v))

// Lo que en Supabase hacen los triggers avisar_peticion y avisar_stock_minimo
const avisar = (aviso) => {
  const fila = { id: crypto.randomUUID(), destinatario_id: null, destinatario_rol: null, created_at: new Date().toISOString(), ...aviso }
  tabla('avisos').push(fila)
  emitir('avisos', 'INSERT', fila)
}

const avisarSiMinimo = (consumible, stockAnterior, origenId) => {
  if (consumible.favorito && consumible.stock_minimo != null &&
      consumible.stock <= consumible.stock_minimo && stockAnterior > consumible.stock_minimo) {
    avisar({
      tipo: 'stock_minimo', destinatario_rol: 'jefe_seccion', origen_id: origenId, referencia_id: consumible.id,
      mensaje: `${consumible.nombre} ha llegado al mínimo: quedan ${consumible.stock} ${consumible.unidad}`,
    })
  }
}

const UNIDADES = ['unidades', 'cajas', 'rollos']

const funciones = {
  crear_lote() {
    const usuario = exigir('lote:crear', 'crear lotes')
    const ahora = new Date()
    const prefijo = prefijoCodigoLote(ahora)
    const codigos = tabla('lotes').map((l) => l.codigo).filter((c) => c.startsWith(prefijo))
    const lote = {
      id: crypto.randomUUID(),
      codigo: siguienteCodigoLote(codigos, ahora),
      estado: 'pendiente',
      creado_por: usuario.id,
      programador_id: null,
      fecha_inicio_programacion: null,
      fecha_finalizacion: null,
      fecha_completado: null,
      puesto: null,
      escaneo_url: null,
      fase_actual: null,
      archivado: false,
      prioridad: Math.max(0, ...tabla('lotes').map((l) => l.prioridad ?? 0)) + 1,
      created_at: ahora.toISOString(),
    }
    tabla('lotes').push(lote)
    return lote
  },

  editar_codigo_lote({ p_lote_id, p_codigo }) {
    const usuario = exigir('lote:tomar', 'editar códigos de lote')
    const lote = buscarLote(p_lote_id)
    const codigo = String(p_codigo ?? '').trim()

    if (lote.estado !== 'pendiente') throw new ErrorRpc('Solo se puede cambiar el código de un lote pendiente.')
    if (lote.creado_por !== usuario.id && !puede(usuario.rol, 'lote:editar_codigo')) {
      throw new ErrorRpc('Solo quien creó el lote o un jefe de sección puede cambiar su código.', '42501')
    }
    if (!codigo) throw new ErrorRpc('El código no puede estar vacío.')
    if (tabla('lotes').some((l) => l.codigo === codigo && l.id !== lote.id)) {
      throw new ErrorRpc(`Ya existe un lote con el código ${codigo}.`, '23505')
    }

    lote.codigo = codigo
    return lote
  },

  tomar_lote({ p_lote_id }) {
    const usuario = exigir('lote:tomar', 'tomar lotes')
    const lote = buscarLote(p_lote_id)
    if (lote.estado !== 'pendiente') throw new ErrorRpc('Este lote ya no está pendiente: alguien lo tomó antes.')

    Object.assign(lote, {
      estado: 'programando',
      programador_id: usuario.id,
      fecha_inicio_programacion: new Date().toISOString(),
    })
    return lote
  },

  dejar_lote({ p_lote_id }) {
    const usuario = exigir('lote:dejar', 'dejar lotes')
    const lote = buscarLote(p_lote_id)
    if (lote.estado !== 'programando') throw new ErrorRpc('Solo se puede dejar un lote que se está programando.')
    if (lote.programador_id !== usuario.id && usuario.rol !== 'admin') {
      throw new ErrorRpc('Solo quien programa el lote puede dejarlo.', '42501')
    }

    reemplazarTabla('lote_involucrados', tabla('lote_involucrados').filter((i) => i.lote_id !== lote.id))
    Object.assign(lote, { estado: 'pendiente', programador_id: null, fecha_inicio_programacion: null })
    return lote
  },

  finalizar_programacion({ p_lote_id, p_puesto, p_escaneo_url }) {
    const usuario = exigir('lote:finalizar_programacion', 'finalizar la programación')
    const lote = buscarLote(p_lote_id)

    if (lote.estado !== 'programando') throw new ErrorRpc('El lote no está en programación.')
    const involucrado = tabla('lote_involucrados').some((i) => i.lote_id === lote.id && i.usuario_id === usuario.id)
    if (lote.programador_id !== usuario.id && !involucrado && !puede(usuario.rol, 'lote:finalizar_ajeno')) {
      throw new ErrorRpc('Solo quien programa el lote o un programador involucrado puede finalizarlo.', '42501')
    }
    if (!Number.isInteger(p_puesto) || p_puesto < 1 || p_puesto > TOTAL_PUESTOS) {
      throw new ErrorRpc('El puesto debe estar entre 1 y 27.')
    }
    if (tabla('lotes').some((l) => l.puesto === p_puesto && l.id !== lote.id)) {
      throw new ErrorRpc(`El puesto ${p_puesto} ya está ocupado.`, '23505')
    }

    Object.assign(lote, {
      estado: 'programado',
      fecha_finalizacion: new Date().toISOString(),
      puesto: p_puesto,
      escaneo_url: p_escaneo_url,
    })
    return lote
  },

  lanzar_lote({ p_lote_id }) {
    const usuario = exigir('lote:lanzar', 'lanzar lotes a producción')
    const lote = buscarLote(p_lote_id)
    if (lote.estado !== 'programado' || lote.fase_actual != null) {
      throw new ErrorRpc('Solo se puede lanzar un lote programado que espera en la estantería.')
    }

    const primera = nombresFases()[0]
    Object.assign(lote, { fase_actual: primera, puesto: null })
    registrarFase(lote.id, primera, usuario.id)
    return lote
  },

  avanzar_fase({ p_lote_id, p_nota = null }) {
    const usuario = exigir('lote:avanzar_fase', 'avanzar fases')
    const lote = buscarLote(p_lote_id)
    if (lote.fase_actual == null || lote.estado === 'finalizada') throw new ErrorRpc('El lote no está en producción.')

    const siguiente = faseSiguiente(lote.fase_actual)

    // Nota opcional de quien cierra la fase: se guarda con la fase que se cierra
    const nota = String(p_nota ?? '').trim()
    if (nota) {
      tabla('lote_notas').push({
        id: crypto.randomUUID(), lote_id: lote.id, fase: lote.fase_actual, autor_id: usuario.id,
        texto: nota, created_at: new Date().toISOString(), editado_at: null,
      })
    }

    if (!siguiente) {
      Object.assign(lote, { estado: 'finalizada', fecha_completado: new Date().toISOString() })
    } else {
      lote.fase_actual = siguiente
      registrarFase(lote.id, siguiente, usuario.id)
    }
    return lote
  },

  previsualizar_deshacer_fase({ p_lote_id }) {
    exigir('lote:deshacer_fase', 'deshacer fases')
    const lote = buscarLote(p_lote_id)

    if (lote.fase_actual == null) throw new ErrorRpc('El lote no está en producción.')
    if (lote.archivado) throw new ErrorRpc('El lote está archivado.')

    if (lote.estado === 'finalizada') {
      return { accion: 'reabrir', fase_actual: null, fase_destino: lote.fase_actual, puesto: null }
    }

    const historial = historialDe(lote.id)
    const anterior = historial[historial.length - 2]
    if (anterior) {
      return { accion: 'fase_anterior', fase_actual: lote.fase_actual, fase_destino: anterior.fase, puesto: null }
    }

    const puesto = primerPuestoLibre()
    if (puesto == null) throw new ErrorRpc('No hay puestos libres en la estantería para devolver el lote.')
    return { accion: 'sacar_de_produccion', fase_actual: lote.fase_actual, fase_destino: null, puesto }
  },

  deshacer_fase(parametros) {
    const plan = funciones.previsualizar_deshacer_fase(parametros)
    const lote = buscarLote(parametros.p_lote_id)

    if (plan.accion === 'reabrir') {
      Object.assign(lote, { estado: 'programado', fecha_completado: null })
    } else if (plan.accion === 'fase_anterior') {
      const ultima = historialDe(lote.id).at(-1)
      reemplazarTabla('lote_fases_historial', tabla('lote_fases_historial').filter((h) => h !== ultima))
      lote.fase_actual = plan.fase_destino
    } else {
      reemplazarTabla('lote_fases_historial', tabla('lote_fases_historial').filter((h) => h.lote_id !== lote.id))
      Object.assign(lote, { fase_actual: null, puesto: plan.puesto })
    }
    return plan
  },

  reordenar_lotes({ p_ids }) {
    exigir('lote:priorizar', 'cambiar la prioridad de los lotes')
    const ids = p_ids ?? []
    const lotes = ids.map((id) => tabla('lotes').find((l) => l.id === id))
    if (lotes.some((l) => !l) || new Set(ids).size !== ids.length) {
      throw new ErrorRpc('La lista de lotes no es válida.')
    }
    // Los lotes reciben, en el nuevo orden, las prioridades que ya tenían entre ellos
    const prioridades = lotes.map((l) => l.prioridad).sort((a, b) => a - b)
    lotes.forEach((l, i) => {
      l.prioridad = prioridades[i]
    })
    return null
  },

  establecer_involucrados({ p_lote_id, p_usuarios }) {
    const usuario = exigir('lote:involucrar', 'involucrar programadores')
    const lote = buscarLote(p_lote_id)
    const usuarios = [...new Set(p_usuarios ?? [])]

    if (lote.estado !== 'programando') {
      throw new ErrorRpc('Solo se puede involucrar a otros mientras el lote se está programando.')
    }
    if (lote.programador_id !== usuario.id && usuario.rol !== 'admin') {
      throw new ErrorRpc('Solo quien programa el lote puede involucrar a otros.', '42501')
    }
    const programadores = new Set(
      tabla('profiles').filter((p) => ['programador', 'jefe_seccion'].includes(p.role)).map((p) => p.id)
    )
    if (usuarios.some((u) => u === lote.programador_id || !programadores.has(u))) {
      throw new ErrorRpc('Solo se puede involucrar a otros programadores.')
    }

    reemplazarTabla('lote_involucrados', [
      ...tabla('lote_involucrados').filter((i) => i.lote_id !== lote.id),
      ...usuarios.map((u) => ({ lote_id: lote.id, usuario_id: u })),
    ])
    return null
  },

  crear_nota_lote({ p_lote_id, p_texto }) {
    const usuario = exigir('lote:notas', 'escribir notas')
    const lote = buscarLote(p_lote_id)
    const texto = String(p_texto ?? '').trim()
    if (!texto) throw new ErrorRpc('La nota no puede estar vacía.')

    const nota = {
      id: crypto.randomUUID(),
      lote_id: lote.id,
      fase: lote.estado === 'finalizada' ? null : lote.fase_actual,
      autor_id: usuario.id,
      texto,
      created_at: new Date().toISOString(),
      editado_at: null,
    }
    tabla('lote_notas').push(nota)
    return nota
  },

  editar_nota_lote({ p_nota_id, p_texto }) {
    const usuario = exigir('lote:notas', 'editar notas')
    const nota = tabla('lote_notas').find((n) => n.id === p_nota_id)
    if (!nota) throw new ErrorRpc('La nota no existe.', 'P0002')
    if (nota.autor_id !== usuario.id && usuario.rol !== 'admin') {
      throw new ErrorRpc('Solo quien escribió la nota puede editarla.', '42501')
    }
    const texto = String(p_texto ?? '').trim()
    if (!texto) throw new ErrorRpc('La nota no puede estar vacía.')

    Object.assign(nota, { texto, editado_at: new Date().toISOString() })
    return nota
  },

  listar_usuarios() {
    exigir('usuarios:asignar_roles', 'gestionar usuarios')
    const emails = new Map(USUARIOS_DEMO.map((u) => [u.id, u.email]))
    return [...tabla('profiles')]
      .map((p) => ({
        id: p.id,
        nombre: p.nombre,
        email: emails.get(p.id) ?? null,
        role: p.role,
        created_at: p.created_at ?? null,
        ultimo_acceso: p.ultimo_acceso ?? null,
      }))
      .sort((a, b) => (a.role != null) - (b.role != null) || a.nombre.localeCompare(b.nombre))
  },

  asignar_rol({ p_usuario_id, p_rol }) {
    const usuario = exigir('usuarios:asignar_roles', 'asignar roles')
    if (p_usuario_id === usuario.id) throw new ErrorRpc('No puedes cambiar tu propio rol.')
    if (p_rol != null && !ROLES_VALIDOS.includes(p_rol)) throw new ErrorRpc(`Rol no válido: ${p_rol}.`)

    const perfil = tabla('profiles').find((p) => p.id === p_usuario_id)
    if (!perfil) throw new ErrorRpc('El usuario no existe.', 'P0002')
    perfil.role = p_rol ?? null
    return perfil
  },

  alta_retal({ p_material, p_espesor, p_ancho, p_largo, p_cantidad = 1 }) {
    exigir('chapa:gestionar_retales', 'gestionar retales')
    const material = String(p_material ?? '').trim()
    if (!material) throw new ErrorRpc('Indica el material.')
    if (!(p_espesor > 0 && p_ancho > 0 && p_largo > 0)) {
      throw new ErrorRpc('Espesor, ancho y largo deben ser mayores que 0.')
    }
    if (!(p_cantidad >= 1)) throw new ErrorRpc('La cantidad debe ser al menos 1.')

    const existente = tabla('chapas_retales').find(
      (r) =>
        r.material.toLowerCase() === material.toLowerCase() &&
        Number(r.espesor) === p_espesor && Number(r.ancho) === p_ancho && Number(r.largo) === p_largo
    )
    if (existente) {
      existente.cantidad += p_cantidad
      return { retal: existente, sumado: true }
    }

    const retal = {
      ...valoresPorDefecto('chapas_retales'),
      material, espesor: p_espesor, ancho: p_ancho, largo: p_largo, cantidad: p_cantidad,
    }
    tabla('chapas_retales').push(retal)
    return { retal, sumado: false }
  },

  ajustar_cantidad_retal({ p_retal_id, p_delta }) {
    exigir('chapa:gestionar_retales', 'gestionar retales')
    if (!p_delta) throw new ErrorRpc('Indica cuántas unidades sumar o restar.')
    const retal = tabla('chapas_retales').find((r) => r.id === p_retal_id)
    if (!retal) throw new ErrorRpc('El retal no existe.', 'P0002')
    if (retal.cantidad + p_delta < 0) throw new ErrorRpc('No quedan suficientes unidades de este retal.')
    retal.cantidad += p_delta
    return retal
  },

  guardar_torreta({ p_posiciones }) {
    exigir('seccion:herramientas', 'editar la torreta')
    if (!Array.isArray(p_posiciones)) throw new ErrorRpc('Formato de posiciones no válido.')

    const posiciones = tabla('torreta_posiciones')
    const herramientas = tabla('herramientas')
    if (p_posiciones.some((c) => !posiciones.some((p) => p.id === c.id))) {
      throw new ErrorRpc('Alguna posición de la torreta no existe.', 'P0002')
    }
    if (p_posiciones.some((c) => c.herramienta_id && herramientas.find((h) => h.id === c.herramienta_id)?.tipo !== 'punzon')) {
      throw new ErrorRpc('Solo se pueden montar punzones del inventario.')
    }

    // Se comprueba con todos los cambios aplicados (todo o nada)
    const cambios = new Map(p_posiciones.map((c) => [c.id, c]))
    const resultado = posiciones.map((p) => {
      const c = cambios.get(p.id)
      return c
        ? { ...p, tipo: String(c.tipo ?? '').trim() || null, es_index: Boolean(c.es_index), herramienta_id: c.herramienta_id || null }
        : p
    })
    const montados = new Map()
    resultado.forEach((p) => p.herramienta_id && montados.set(p.herramienta_id, (montados.get(p.herramienta_id) ?? 0) + 1))
    const exceso = herramientas
      .filter((h) => (montados.get(h.id) ?? 0) > h.stock)
      .sort((a, b) => a.codigo.localeCompare(b.codigo))[0]
    if (exceso) {
      throw new ErrorRpc(
        `No hay unidades suficientes de ${exceso.codigo}: ${exceso.stock} en stock y ${montados.get(exceso.id)} posiciones.`
      )
    }

    reemplazarTabla('torreta_posiciones', resultado)
    return null
  },

  solicitar_consumible({ p_nombre, p_cantidad, p_unidad = 'unidades', p_nota = null }) {
    const usuario = exigir('consumible:solicitar', 'pedir consumibles')
    const nombre = String(p_nombre ?? '').trim()
    if (!nombre) throw new ErrorRpc('Indica qué hay que pedir.')
    if (!(p_cantidad >= 1)) throw new ErrorRpc('La cantidad debe ser al menos 1.')

    let consumible = tabla('consumibles').find((c) => c.nombre.trim().toLowerCase() === nombre.toLowerCase())
    if (!consumible) {
      consumible = {
        id: crypto.randomUUID(), nombre, unidad: UNIDADES.includes(p_unidad) ? p_unidad : 'unidades',
        stock: 0, favorito: false, stock_minimo: null, created_at: new Date().toISOString(),
      }
      tabla('consumibles').push(consumible)
    }

    // Si ya está en "A pedir", se suma la cantidad en vez de repetirlo
    const yaPedido = tabla('peticiones_consumible')
      .filter((p) => p.consumible_id === consumible.id && p.estado === 'a_pedir')
      .sort((x, y) => x.created_at.localeCompare(y.created_at))[0]
    if (yaPedido) {
      yaPedido.cantidad += p_cantidad
      return yaPedido
    }

    const peticion = {
      id: crypto.randomUUID(), consumible_id: consumible.id, cantidad: p_cantidad, cantidad_recibida: 0, estado: 'a_pedir',
      nota: String(p_nota ?? '').trim() || null, solicitado_por: usuario.id, pedido_por: null, recibido_por: null,
      created_at: new Date().toISOString(), pedido_at: null, recibido_at: null,
    }
    tabla('peticiones_consumible').push(peticion)
    avisar({
      tipo: 'peticion_nueva', destinatario_rol: 'jefe_seccion', origen_id: usuario.id, referencia_id: peticion.id,
      mensaje: `Nueva petición: ${p_cantidad} ${consumible.unidad} de ${consumible.nombre}`,
    })
    return peticion
  },

  marcar_consumible_pedido({ p_peticion_id }) {
    const usuario = exigir('consumible:gestionar', 'tramitar pedidos de consumibles')
    const peticion = tabla('peticiones_consumible').find((p) => p.id === p_peticion_id && p.estado === 'a_pedir')
    if (!peticion) throw new ErrorRpc('La petición no existe o ya estaba pedida.')

    // Si ya hay un pedido en camino del mismo artículo (sin nada recibido), se suma a él
    const enCamino = tabla('peticiones_consumible')
      .filter((p) => p.consumible_id === peticion.consumible_id && p.estado === 'pedido' && !p.cantidad_recibida)
      .sort((x, y) => x.pedido_at.localeCompare(y.pedido_at))[0]
    if (enCamino) {
      enCamino.cantidad += peticion.cantidad
      reemplazarTabla('peticiones_consumible', tabla('peticiones_consumible').filter((p) => p.id !== peticion.id))
      return enCamino
    }

    Object.assign(peticion, { estado: 'pedido', pedido_por: usuario.id, pedido_at: new Date().toISOString() })
    const c = tabla('consumibles').find((x) => x.id === peticion.consumible_id)
    if (peticion.solicitado_por) {
      avisar({
        tipo: 'peticion_pedida', destinatario_id: peticion.solicitado_por, origen_id: usuario.id, referencia_id: peticion.id,
        mensaje: `Ya está pedido: ${peticion.cantidad} ${c.unidad} de ${c.nombre}`,
      })
    }
    return peticion
  },

  // Recibir todo o parte; lo recibido suma al stock. Se cierra al llegar todo o con "dar por servido"
  recibir_consumible({ p_peticion_id, p_cantidad, p_dar_por_servido = false }) {
    const usuario = exigir('consumible:gestionar', 'recibir pedidos de consumibles')
    if (!Number.isInteger(p_cantidad) || p_cantidad < 0) throw new ErrorRpc('Indica cuánto ha llegado.')
    if (p_cantidad === 0 && !p_dar_por_servido) throw new ErrorRpc('Indica cuánto ha llegado o márcalo como servido.')
    const peticion = tabla('peticiones_consumible').find((p) => p.id === p_peticion_id && p.estado === 'pedido')
    if (!peticion) throw new ErrorRpc('La petición no existe o no está pedida.')

    peticion.cantidad_recibida = (peticion.cantidad_recibida ?? 0) + p_cantidad
    const c = tabla('consumibles').find((x) => x.id === peticion.consumible_id)
    c.stock += p_cantidad

    if (peticion.cantidad_recibida >= peticion.cantidad || p_dar_por_servido) {
      Object.assign(peticion, { estado: 'recibido', recibido_por: usuario.id, recibido_at: new Date().toISOString() })
      if (peticion.solicitado_por) {
        avisar({
          tipo: 'peticion_recibida', destinatario_id: peticion.solicitado_por, origen_id: usuario.id, referencia_id: peticion.id,
          mensaje: `Ha llegado: ${peticion.cantidad_recibida} ${c.unidad} de ${c.nombre}`,
        })
      }
    }
    return peticion
  },

  marcar_consumible_recibido({ p_peticion_id }) {
    const peticion = tabla('peticiones_consumible').find((p) => p.id === p_peticion_id)
    const pendiente = peticion ? Math.max(peticion.cantidad - (peticion.cantidad_recibida ?? 0), 0) : 0
    return funciones.recibir_consumible({ p_peticion_id, p_cantidad: pendiente, p_dar_por_servido: true })
  },

  ajustar_stock_consumible({ p_consumible_id, p_delta }) {
    const usuario = exigir('consumible:usar', 'cambiar el stock de consumibles')
    if (!p_delta) throw new ErrorRpc('Indica cuántas unidades sumar o restar.')
    const c = tabla('consumibles').find((x) => x.id === p_consumible_id)
    if (!c) throw new ErrorRpc('El consumible no existe.', 'P0002')
    if (c.stock + p_delta < 0) throw new ErrorRpc('No hay tanto stock.')

    const anterior = c.stock
    c.stock += p_delta
    avisarSiMinimo(c, anterior, usuario.id)
    return c
  },

  archivar_lote({ p_lote_id }) {
    exigir('lote:archivar', 'archivar lotes')
    const lote = buscarLote(p_lote_id)
    if (lote.estado !== 'finalizada') throw new ErrorRpc('Solo se pueden archivar lotes finalizados.')
    lote.archivado = true
    return lote
  },
}

export const ejecutarRpc = (nombre, parametros = {}) => {
  const funcion = funciones[nombre]
  if (!funcion) {
    return { data: null, error: { message: `Función no disponible en modo local: ${nombre}`, code: 'PGRST202' } }
  }
  try {
    const data = funcion(parametros ?? {})
    guardar()
    return { data: copia(data), error: null }
  } catch (err) {
    return { data: null, error: { message: err.message, code: err.code } }
  }
}
