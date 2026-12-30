import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, LogOut, Plus, Loader2, Archive, ArrowLeftCircle, FileBarChart } from 'lucide-react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import { supabase } from '../lib/supabaseClient'
import { useFases } from '../context/fasesContexto'
import LoteCard from '../components/lotes/LoteCard'
import LoteForm from '../components/lotes/LoteForm'
import FinalizarLoteModal from '../components/lotes/FinalizarLoteModal'
import CerrarFaseModal from '../components/lotes/CerrarFaseModal'
import FiltrosLotes from '../components/lotes/FiltrosLotes'
import { prefijoCodigoLote, siguienteCodigoLote } from '../utils/codigoLote'
import { filtrarLotes, agruparPorEstado, FILTROS_VACIOS } from '../utils/filtrosLotes'
import { generarInformeProduccionPdf } from '../utils/generarInformeProduccionPdf'
import { animarLotePedido } from '../utils/animarLotePedido'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

const DIAS_ANTES_DE_ARCHIVAR = 30

// Todo el tablero en una sola consulta, con sus relaciones
const SELECT_TABLERO = `
  *,
  creador:profiles!creado_por(nombre),
  programador:profiles!programador_id(nombre),
  involucrados:lote_involucrados(usuario:profiles!usuario_id(id, nombre)),
  notas:lote_notas(id, fase, texto, created_at, editado_at, autor_id, autor:profiles!autor_id(nombre)),
  incidencias(id, created_at)
`

const mapLote = (row) => ({
  ...row,
  creador_nombre: row.creador?.nombre ?? 'Desconocido',
  programador_nombre: row.programador?.nombre ?? null,
  involucrados: (row.involucrados ?? []).map((i) => i.usuario).filter(Boolean),
  num_incidencias: row.incidencias?.length ?? 0,
  // Las creadas mientras se programaba (las únicas que se ven en la tarjeta tras salir de programación)
  num_incidencias_programacion: (row.incidencias ?? []).filter(
    (i) => !row.fecha_finalizacion || i.created_at <= row.fecha_finalizacion
  ).length,
  notas: (row.notas ?? [])
    .map((n) => ({ ...n, autor_nombre: n.autor?.nombre ?? 'Desconocido' }))
    .sort((a, b) => a.created_at.localeCompare(b.created_at)),
})

const subirEscaneo = async (archivo) => {
  const nombreArchivo = `${crypto.randomUUID()}-${archivo.name}`

  const { error } = await supabase.storage.from('lotes-escaneos').upload(nombreArchivo, archivo)
  if (error) throw error

  const { data } = supabase.storage.from('lotes-escaneos').getPublicUrl(nombreArchivo)
  return data.publicUrl
}

// Tarjeta que se puede arrastrar (solo para quien puede priorizar)
const LoteOrdenable = ({ lote, ...props }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lote.id })
  return (
    <LoteCard
      ref={setNodeRef}
      lote={lote}
      arrastre={{ ...attributes, ...listeners }}
      estiloArrastre={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 10 : undefined,
        opacity: isDragging ? 0.85 : undefined,
      }}
      {...props}
    />
  )
}

const Lotes = () => {
  const navigate = useNavigate()
  const [parametros] = useSearchParams()
  const { logout, profile } = useAuth()
  const catalogoFases = useFases()
  const { nombres: nombresFases } = catalogoFases

  const [lotes, setLotes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [vistaArchivados, setVistaArchivados] = useState(false)
  const [loteAFinalizar, setLoteAFinalizar] = useState(null)
  const [loteACerrar, setLoteACerrar] = useState(null)
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [destacado, setDestacado] = useState(parametros.get('lote'))
  const [lotePedido, setLotePedido] = useState(null) // id del lote que alguien acaba de pedirse
  const [generandoInforme, setGenerandoInforme] = useState(false)
  const refsTarjetas = useRef(new Map())

  const rol = profile?.role
  const puedePriorizar = puede(rol, 'lote:priorizar') && !vistaArchivados

  const cargarLotes = useCallback(
    async (archivados) => {
      setError(null)
      const limite = new Date(Date.now() - DIAS_ANTES_DE_ARCHIVAR * 86400000).toISOString()

      let query = supabase.from('lotes').select(SELECT_TABLERO).order('prioridad', { ascending: true })

      if (archivados) {
        // Archivados: manual (archivado = true) o finalizados hace más de N días
        query = query.or(`archivado.eq.true,and(estado.eq.finalizada,fecha_completado.lt.${limite})`)
      } else {
        query = query
          .eq('archivado', false)
          .or(`estado.neq.finalizada,fecha_completado.gte.${limite},fecha_completado.is.null`)
      }

      if (rol === 'jefe_turno') {
        query = query.in('estado', ['programado', 'finalizada'])
      }

      const { data, error } = await query

      if (error) setError(error.message)
      else setLotes(data.map(mapLote))
      setCargando(false)
    },
    [rol]
  )

  useEffect(() => {
    if (!profile) return
    // La primera carga (o el cambio a archivados) muestra el indicador; las recargas tras una acción no
    const cargar = async () => {
      setCargando(true)
      await cargarLotes(vistaArchivados)
    }
    cargar()
  }, [vistaArchivados, profile, cargarLotes])

  // Lote recién pedido: cuando ya se ve en su sitio (tablero filtrado en
  // Programando), se agranda en el centro y vuelve a su posición; luego queda resaltado
  useEffect(() => {
    if (!lotePedido || cargando) return
    const nodo = refsTarjetas.current.get(lotePedido)
    if (!nodo) return
    let activo = true
    const frame = requestAnimationFrame(() => {
      animarLotePedido(nodo).then(() => {
        if (!activo) return
        setDestacado(lotePedido)
        setLotePedido(null)
      })
    })
    return () => {
      activo = false
      cancelAnimationFrame(frame)
    }
  }, [lotePedido, cargando])

  // Lote destacado (?lote=id): llevarlo a la vista y quitar el destacado al rato
  useEffect(() => {
    if (!destacado || cargando) return
    refsTarjetas.current.get(destacado)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const t = setTimeout(() => setDestacado(null), 4000)
    return () => clearTimeout(t)
  }, [destacado, cargando])

  const lotesVisibles = useMemo(() => filtrarLotes(lotes, filtros, nombresFases), [lotes, filtros, nombresFases])
  const grupos = useMemo(() => agruparPorEstado(lotesVisibles, nombresFases), [lotesVisibles, nombresFases])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  // Todos los cambios los hace el servidor (funciones RPC), que comprueba
  // rol, dueño y estado. Aquí solo se llama y se recarga.
  const ejecutar = async (funcion, parametrosRpc, mensajeError) => {
    const { data, error } = await supabase.rpc(funcion, parametrosRpc)
    if (error) {
      alert(`${mensajeError}: ${error.message}`)
      return null
    }
    await cargarLotes(vistaArchivados)
    return data ?? true
  }

  // Código previsto para el formulario (el definitivo lo asigna el servidor al crear)
  const obtenerCodigoPrevisto = useCallback(async () => {
    const ahora = new Date()
    const { data, error } = await supabase.from('lotes').select('codigo').like('codigo', `${prefijoCodigoLote(ahora)}%`)
    if (error) throw error
    return siguienteCodigoLote(data.map((l) => l.codigo), ahora)
  }, [])

  const handleCrearLote = async () => {
    const creado = await ejecutar('crear_lote', undefined, 'No se pudo crear el lote')
    if (creado) setMostrarFormulario(false)
  }

  const handleConfirmarFinalizacion = async ({ puesto, archivoEscaneo }) => {
    let escaneoUrl
    try {
      escaneoUrl = await subirEscaneo(archivoEscaneo)
    } catch (err) {
      alert(`No se pudo subir el escaneo: ${err.message}`)
      return
    }

    const hecho = await ejecutar(
      'finalizar_programacion',
      { p_lote_id: loteAFinalizar.id, p_puesto: puesto, p_escaneo_url: escaneoUrl },
      'No se pudo finalizar el lote'
    )
    if (hecho) setLoteAFinalizar(null)
  }

  const handleLanzarProduccion = async (lote) => {
    const confirmado = window.confirm(
      `¿Lanzar el lote ${lote.codigo} a producción? Saldrá de la estantería y pasará a la primera fase.`
    )
    if (!confirmado) return
    await ejecutar('lanzar_lote', { p_lote_id: lote.id }, 'No se pudo lanzar el lote')
  }

  // Cerrar fase: se confirma en un modal que permite dejar una nota para todos
  const handleAvanzarFase = (lote) => setLoteACerrar(lote)

  const handleConfirmarCierre = (lote, nota) =>
    ejecutar('avanzar_fase', { p_lote_id: lote.id, p_nota: nota || null }, 'No se pudo avanzar la fase')

  const handleEliminar = async (id) => {
    const confirmado = window.confirm(
      '¿Seguro que quieres eliminar este lote? Esta acción no se puede deshacer y también eliminará todas sus incidencias asociadas.'
    )
    if (!confirmado) return

    const { error } = await supabase.from('lotes').delete().eq('id', id)
    if (error) {
      alert(`No se pudo eliminar el lote: ${error.message}`)
      return
    }
    await cargarLotes(vistaArchivados)
  }

  const acciones = {
    // Tras pedírselo, el tablero pasa a "Programando" y resalta el lote
    onAutoasignar: async (id) => {
      const hecho = await ejecutar('tomar_lote', { p_lote_id: id }, 'No se pudo asignar el lote')
      if (hecho) {
        setFiltros({ ...FILTROS_VACIOS, estado: 'programando' })
        setLotePedido(id)
      }
      return hecho
    },
    onDejar: async (lote) => {
      const confirmado = window.confirm(
        `¿Dejar el lote ${lote.codigo}? Volverá a pendientes para que otro programador se lo pida.`
      )
      if (!confirmado) return
      await ejecutar('dejar_lote', { p_lote_id: lote.id }, 'No se pudo dejar el lote')
    },
    onFinalizar: setLoteAFinalizar,
    onEliminar: handleEliminar,
    onLanzarProduccion: handleLanzarProduccion,
    onAvanzarFase: handleAvanzarFase,
    onArchivar: (id) => ejecutar('archivar_lote', { p_lote_id: id }, 'No se pudo archivar el lote'),
    onEditarCodigo: (lote, codigo) =>
      ejecutar('editar_codigo_lote', { p_lote_id: lote.id, p_codigo: codigo }, 'No se pudo cambiar el código'),
    onDeshacerFase: (lote) => ejecutar('deshacer_fase', { p_lote_id: lote.id }, 'No se pudo deshacer la fase'),
    onGuardarInvolucrados: (lote, usuarios) =>
      ejecutar('establecer_involucrados', { p_lote_id: lote.id, p_usuarios: usuarios }, 'No se pudo guardar'),
    onCrearNota: (lote, texto) =>
      ejecutar('crear_nota_lote', { p_lote_id: lote.id, p_texto: texto }, 'No se pudo guardar la nota'),
    onEditarNota: (nota, texto) =>
      ejecutar('editar_nota_lote', { p_nota_id: nota.id, p_texto: texto }, 'No se pudo editar la nota'),
  }

  // Arrastrar y soltar: se reordenan los lotes visibles; los ocultos por un
  // filtro conservan su sitio (el servidor reparte sus mismas prioridades)
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleSoltar = async ({ active, over }) => {
    if (!over || active.id === over.id) return
    // Solo se reordena dentro de la misma sección
    const grupoDe = (id) => grupos.find((g) => g.lotes.some((l) => l.id === id))?.valor
    if (grupoDe(active.id) !== grupoDe(over.id)) return

    const ids = lotesVisibles.map((l) => l.id)
    const nuevoOrden = arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id))

    // Cambio inmediato en pantalla; luego se confirma con el servidor
    const visibles = new Set(ids)
    const porId = new Map(lotes.map((l) => [l.id, l]))
    let i = 0
    setLotes(lotes.map((l) => (visibles.has(l.id) ? porId.get(nuevoOrden[i++]) : l)))

    await ejecutar('reordenar_lotes', { p_ids: nuevoOrden }, 'No se pudo cambiar la prioridad')
  }

  // Informe de producción: consulta propia (sin los filtros del tablero) con
  // todos los lotes en producción y la fecha de entrada en su fase actual
  const handleInformeProduccion = async () => {
    setGenerandoInforme(true)
    const fechaDatos = new Date()
    const { data, error } = await supabase
      .from('lotes')
      .select('codigo, fase_actual, prioridad, programador:profiles!programador_id(nombre), historial:lote_fases_historial(fase, fecha_cambio)')
      .eq('estado', 'programado')
      .eq('archivado', false)
      .not('fase_actual', 'is', null)
      .order('prioridad', { ascending: true })

    if (error) {
      alert(`No se pudo generar el informe: ${error.message}`)
    } else {
      const enProduccion = data.map((l) => ({
        codigo: l.codigo,
        fase_actual: l.fase_actual,
        prioridad: l.prioridad,
        programador_nombre: l.programador?.nombre ?? null,
        desde: l.historial
          .filter((h) => h.fase === l.fase_actual)
          .map((h) => h.fecha_cambio)
          .sort()
          .at(-1),
      }))
      generarInformeProduccionPdf(enProduccion, catalogoFases, fechaDatos)
    }
    setGenerandoInforme(false)
  }

  const puestosOcupados = lotes.filter((l) => l.puesto != null).map((l) => l.puesto)

  const registrarRef = (id) => (nodo) => {
    if (nodo) refsTarjetas.current.set(id, nodo)
    else refsTarjetas.current.delete(id)
  }

  const tarjeta = (lote) => {
    const props = { lote, destacado: lote.id === destacado, ...acciones }
    return puedePriorizar ? (
      <div key={lote.id} ref={registrarRef(lote.id)} className="h-full">
        <LoteOrdenable {...props} />
      </div>
    ) : (
      <LoteCard key={lote.id} {...props} ref={registrarRef(lote.id)} />
    )
  }

  // Secciones por estado (Pendientes, Programando, Programados...)
  const secciones = grupos.map((g) => (
    <section key={g.valor} className="mb-8">
      <div className="flex items-center gap-3 mb-3">
        <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">{g.seccion}</h2>
        <span className="text-xs text-slate-500">{g.lotes.length}</span>
        <div className="flex-1 h-px bg-slate-700" />
        {/* Informe de todos los lotes en producción (sin aplicar los filtros del tablero) */}
        {g.valor === 'produccion' && !vistaArchivados && puede(rol, 'lote:informe_produccion') && (
          <button
            onClick={handleInformeProduccion}
            disabled={generandoInforme}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-slate-50 bg-slate-900 hover:bg-slate-800 border border-slate-800 disabled:opacity-50 rounded-lg transition-colors"
          >
            {generandoInforme ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileBarChart className="w-3.5 h-3.5" />}
            Informe de producción
          </button>
        )}
      </div>
      {/* auto-rows-fr: dentro de cada sección, todas las tarjetas miden lo mismo */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 auto-rows-fr gap-4">
        {puedePriorizar ? (
          <SortableContext items={g.lotes.map((l) => l.id)} strategy={rectSortingStrategy}>
            {g.lotes.map(tarjeta)}
          </SortableContext>
        ) : (
          g.lotes.map(tarjeta)
        )}
      </div>
    </section>
  ))

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-slate-50">{vistaArchivados ? 'Lotes archivados' : 'Lotes'}</h1>
            <SemanaActual />
          </div>

          <div className="flex items-center gap-4">
            {profile?.nombre && <span className="hidden sm:inline text-sm text-slate-400">{profile.nombre}</span>}
            <BotonTema />
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-50 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {mostrarFormulario ? (
          <LoteForm
            obtenerCodigoPropuesto={obtenerCodigoPrevisto}
            onSubmit={handleCrearLote}
            onCancel={() => setMostrarFormulario(false)}
          />
        ) : (
          <>
            <div className="flex flex-wrap justify-end gap-3 mb-5">
              <button
                onClick={() => setVistaArchivados((prev) => !prev)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-300 hover:text-slate-50 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
              >
                {vistaArchivados ? <ArrowLeftCircle className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                {vistaArchivados ? 'Volver a lotes activos' : 'Ver archivados'}
              </button>

              {!vistaArchivados && puede(rol, 'lote:crear') && (
                <button
                  onClick={() => setMostrarFormulario(true)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Crear lote
                </button>
              )}
            </div>

            <FiltrosLotes filtros={filtros} onChange={setFiltros} total={lotes.length} visibles={lotesVisibles.length} />

            {vistaArchivados && (
              <p className="text-xs text-slate-500 mb-4">
                Lotes archivados manualmente, o finalizados hace más de {DIAS_ANTES_DE_ARCHIVAR} días. Solo consulta.
              </p>
            )}
            {puedePriorizar && lotesVisibles.length > 1 && (
              <p className="text-xs text-slate-500 mb-4">Arrastra las tarjetas por el asa para cambiar la prioridad.</p>
            )}

            {cargando && (
              <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                <Loader2 className="w-5 h-5 animate-spin" />
                Cargando lotes...
              </div>
            )}

            {error && (
              <div className="text-center py-16">
                <p className="text-red-400 text-sm">Error al cargar lotes: {error}</p>
              </div>
            )}

            {!cargando && !error && lotesVisibles.length === 0 && (
              <div className="text-center py-16">
                <p className="text-slate-500 text-sm">
                  {lotes.length > 0
                    ? 'Ningún lote coincide con los filtros.'
                    : vistaArchivados
                      ? 'No hay lotes archivados todavía.'
                      : 'No hay lotes creados todavía.'}
                </p>
              </div>
            )}

            {!cargando && !error && lotesVisibles.length > 0 && (
              puedePriorizar ? (
                <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={handleSoltar}>
                  {secciones}
                </DndContext>
              ) : (
                secciones
              )
            )}
          </>
        )}
      </main>

      {loteACerrar && (
        <CerrarFaseModal lote={loteACerrar} onClose={() => setLoteACerrar(null)} onConfirmar={handleConfirmarCierre} />
      )}

      {loteAFinalizar && (
        <FinalizarLoteModal
          lote={loteAFinalizar}
          puestosOcupados={puestosOcupados}
          onClose={() => setLoteAFinalizar(null)}
          onConfirmar={handleConfirmarFinalizacion}
        />
      )}
    </div>
  )
}

export default Lotes
