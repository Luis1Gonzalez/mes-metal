import { forwardRef, useState } from 'react'
import {
  Pencil, Check, X, UserPlus, Users, CheckCircle2, PlayCircle, ArrowRightCircle,
  Archive, ChevronLeft, ChevronUp, ChevronDown, GripVertical, Eye, Plus,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/authContexto'
import { puede, esProgramadorDelLote, esInvolucradoEnLote, puedeEditarCodigoLote } from '../../config/permisos'
import { useFases } from '../../context/fasesContexto'
import { estadoVisibleLote } from '../../utils/filtrosLotes'
import { generarInformeLotePdf } from '../../utils/generarInformeLotePdf'
import { fechaCompleta } from '../../utils/fechas'
import BotonMantenerPulsado from '../BotonMantenerPulsado'
import LoteFasesModal from './LoteFasesModal'
import DeshacerFaseModal from './DeshacerFaseModal'
import InvolucradosModal from './InvolucradosModal'
import NotasLote from './NotasLote'
import IncidenciasLoteModal from './IncidenciasLoteModal'

const ESTILO_ESTADO = {
  pendiente: { label: 'Pendiente', dot: 'bg-red-500', color: 'text-red-400 bg-red-500/10 border-red-500/20' },
  programando: { label: 'Programando', dot: 'bg-yellow-400', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  programado: { label: 'Programado', dot: 'bg-orange-400', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  produccion: { label: 'En producción', dot: 'bg-purple-400', color: 'text-purple-300 bg-purple-500/10 border-purple-500/30' },
  almacen: { label: 'En almacén', dot: 'bg-teal-400', color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' },
  finalizada: { label: 'Entregada', dot: 'bg-emerald-400', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
}

const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleDateString('es-ES') : null)

const Dato = ({ etiqueta, children, title, ancho = false }) => (
  <p title={title} className={ancho ? 'col-span-2' : ''}>
    <span className="text-slate-500">{etiqueta}:</span> <span className="text-slate-300">{children}</span>
  </p>
)

// Botones de la fila de acciones
const accionPequena = 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-50'
const accionTexto = 'px-2 py-1.5 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors'
// Botones de contorno de la parte de abajo
const contorno =
  'flex items-center justify-center gap-1 min-w-0 py-2 px-1.5 text-xs font-semibold text-slate-200 bg-slate-800/70 hover:bg-slate-700 border border-slate-600 rounded-lg transition-colors disabled:opacity-40 disabled:hover:bg-slate-800/70'

const LoteCard = forwardRef(function LoteCard(
  {
    lote, destacado = false, arrastre = null, estiloArrastre,
    onAutoasignar, onDejar, onFinalizar, onEliminar, onLanzarProduccion, onAvanzarFase, onArchivar,
    onEditarCodigo, onDeshacerFase, onGuardarInvolucrados, onCrearNota, onEditarNota,
  },
  ref
) {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const fases = useFases()
  const [editandoCodigo, setEditandoCodigo] = useState(false)
  const [codigoEditado, setCodigoEditado] = useState(lote.codigo)
  const [guardandoCodigo, setGuardandoCodigo] = useState(false)
  const [lanzando, setLanzando] = useState(false)
  const [avanzando, setAvanzando] = useState(false)
  const [archivando, setArchivando] = useState(false)
  const [imprimiendo, setImprimiendo] = useState(false)
  const [modal, setModal] = useState(null) // 'fases' | 'deshacer' | 'involucrados' | 'incidencias'
  const [notasAbiertas, setNotasAbiertas] = useState(false)

  const rol = profile?.role
  const estadoVisible = estadoVisibleLote(lote, fases.nombres)
  const estilo = ESTILO_ESTADO[estadoVisible]
  const esMio = esProgramadorDelLote(lote, user?.id)
  const esInvolucrado = esInvolucradoEnLote(lote, user?.id)
  const enProgramacion = lote.estado === 'pendiente' || lote.estado === 'programando'
  const enProduccion = lote.fase_actual != null && lote.estado !== 'finalizada'
  const tieneHistorialDeFases = lote.fase_actual != null || lote.estado === 'finalizada'
  const puedeEditarCodigo = puedeEditarCodigoLote(rol, lote, user?.id)
  const puedeDeshacer = tieneHistorialDeFases && !lote.archivado && puede(rol, 'lote:deshacer_fase')
  const veIncidencias = puede(rol, 'seccion:incidencias')
  // Las notas las ve toda la oficina; escribirlas sueltas, solo los jefes
  // (cualquiera que cierre una fase puede dejar una al cerrarla)
  const veNotas = puede(rol, 'lote:ver_notas') && tieneHistorialDeFases
  const escribeNotas = puede(rol, 'lote:notas') && !lote.archivado

  // En programación se cuentan todas; después, solo las creadas mientras se programaba
  const numIncidencias = enProgramacion ? lote.num_incidencias : lote.num_incidencias_programacion

  // Texto del botón de avance: "Finalizar <actual>". Los lotes antiguos que
  // aún esperan en "Lanzado a producción" (fuera del proceso) muestran "Empezar <primera>".
  const textoAvance = !fases.nombres.includes(lote.fase_actual) && fases.nombres[0]
    ? `Empezar ${fases.nombreVisible(fases.nombres[0])}`
    : `Finalizar ${fases.nombreVisible(lote.fase_actual)}`

  const handleGuardarCodigo = async (e) => {
    e.preventDefault()
    const nuevo = codigoEditado.trim()
    if (!nuevo || nuevo === lote.codigo) {
      setEditandoCodigo(false)
      return
    }
    setGuardandoCodigo(true)
    const hecho = await onEditarCodigo(lote, nuevo)
    setGuardandoCodigo(false)
    if (hecho) setEditandoCodigo(false)
  }

  const conEstado = (setter, accion) => async () => {
    setter(true)
    await accion()
    setter(false)
  }

  const handleArchivar = async () => {
    const confirmado = window.confirm(
      `¿Archivar el lote ${lote.codigo}? Se descargará un informe en PDF con el historial completo antes de archivarlo.`
    )
    if (!confirmado) return

    setArchivando(true)
    try {
      await generarInformeLotePdf(lote, fases)
    } catch (err) {
      alert(`No se pudo generar el informe, el lote no se archivó: ${err.message}`)
      setArchivando(false)
      return
    }
    await onArchivar(lote.id)
    setArchivando(false)
  }

  const handleImprimir = conEstado(setImprimiendo, async () => {
    try {
      await generarInformeLotePdf(lote, fases)
    } catch (err) {
      alert(`No se pudo generar el informe: ${err.message}`)
    }
  })

  // ---- Fila de acciones (izquierda: acción destructiva; derecha: acciones del estado) ----
  let accionIzquierda = null
  const accionesDerecha = []

  if (lote.estado === 'pendiente') {
    if (puede(rol, 'lote:eliminar')) {
      accionIzquierda = (
        <button onClick={() => onEliminar(lote.id)} className={accionTexto}>Eliminar</button>
      )
    }
    if (puede(rol, 'lote:tomar')) {
      accionesDerecha.push(
        <button key="tomar" onClick={() => onAutoasignar(lote.id)} className={`${accionPequena} text-white bg-blue-600 hover:bg-blue-500`}>
          <UserPlus className="w-3.5 h-3.5" />
          Me la pido
        </button>
      )
    }
  }

  // Dejar e Involucrar: solo el dueño. Finalizar: el dueño o un involucrado
  // (verde), o un rol que puede finalizar lotes ajenos (ámbar, con confirmación).
  if (lote.estado === 'programando' && esMio) {
    if (puede(rol, 'lote:dejar')) {
      accionIzquierda = (
        <button onClick={() => onDejar(lote)} className={accionTexto}>Dejar el lote</button>
      )
    }
    if (puede(rol, 'lote:involucrar')) {
      accionesDerecha.push(
        <button key="involucrar" onClick={() => setModal('involucrados')} className={`${accionPequena} text-slate-200 bg-slate-800 hover:bg-slate-700`}>
          <Users className="w-3.5 h-3.5" />
          Involucrar
        </button>
      )
    }
  }

  if (lote.estado === 'programando' && (esMio || esInvolucrado) && puede(rol, 'lote:finalizar_programacion')) {
    accionesDerecha.push(
      <button key="finalizar" onClick={() => onFinalizar(lote)} className={`${accionPequena} text-white bg-emerald-600 hover:bg-emerald-500`}>
        <CheckCircle2 className="w-3.5 h-3.5" />
        Finalizar
      </button>
    )
  } else if (lote.estado === 'programando' && puede(rol, 'lote:finalizar_ajeno')) {
    accionesDerecha.push(
      <button
        key="finalizar-ajeno"
        onClick={() => {
          const confirmado = window.confirm(
            `El lote ${lote.codigo} lo está programando ${lote.programador_nombre}. ¿Seguro que quieres finalizarlo tú?`
          )
          if (confirmado) onFinalizar(lote)
        }}
        title={`Finalizar en nombre de ${lote.programador_nombre}`}
        className={`${accionPequena} text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-dashed border-amber-400/60`}
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        Finalizar
      </button>
    )
  }

  if (lote.estado === 'programado' && !lote.fase_actual && puede(rol, 'lote:lanzar')) {
    accionesDerecha.push(
      <button
        key="lanzar"
        onClick={conEstado(setLanzando, () => onLanzarProduccion(lote))}
        disabled={lanzando}
        className="flex items-center gap-2 px-4 h-9 text-sm font-semibold rounded-lg text-purple-200 bg-purple-500/10 hover:bg-purple-500/20 border border-dashed border-purple-400/50 disabled:opacity-50 transition-colors"
      >
        <PlayCircle className="w-4 h-4" />
        {lanzando ? 'Lanzando...' : 'Lanzar a producción'}
      </button>
    )
  }

  if (puedeDeshacer) {
    accionesDerecha.push(
      <BotonMantenerPulsado
        key="deshacer"
        onCompletado={() => setModal('deshacer')}
        title="Mantén pulsado para deshacer la última fase"
        className="w-9 h-9 flex items-center justify-center rounded-lg text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40"
      >
        <ChevronLeft className="w-4 h-4" />
      </BotonMantenerPulsado>
    )
  }

  if (enProduccion && puede(rol, 'lote:avanzar_fase')) {
    accionesDerecha.push(
      <button
        key="avanzar"
        onClick={conEstado(setAvanzando, () => onAvanzarFase(lote))}
        disabled={avanzando}
        className="flex items-center gap-2 px-4 h-9 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 rounded-lg transition-colors"
      >
        <ArrowRightCircle className="w-4 h-4" />
        {avanzando ? 'Guardando...' : textoAvance}
      </button>
    )
  }

  if (lote.estado === 'finalizada' && !lote.archivado && puede(rol, 'lote:archivar')) {
    accionesDerecha.push(
      <button key="archivar" onClick={handleArchivar} disabled={archivando} className={`${accionPequena} text-slate-200 bg-slate-800 hover:bg-slate-700`}>
        <Archive className="w-3.5 h-3.5" />
        {archivando ? 'Generando informe...' : 'Archivar'}
      </button>
    )
  }

  // ---- Botón de incidencias ----
  // En programación: dividido (ver las del lote | crear una nueva vinculada).
  // Después: solo ver las que se crearon durante la programación.
  // Si ya salió de programación y no tuvo ninguna, no se muestra
  const botonIncidencias = !veIncidencias || (!enProgramacion && numIncidencias === 0) ? null : enProgramacion ? (
    <div className="flex min-w-0 border border-slate-600 rounded-lg overflow-hidden bg-slate-800/70">
      {numIncidencias > 0 && (
        <button
          onClick={() => setModal('incidencias')}
          title="Ver las incidencias del lote"
          className="basis-[30%] shrink-0 flex items-center justify-center gap-1 text-xs font-semibold text-amber-300 hover:bg-slate-700 border-r border-slate-600 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          {numIncidencias}
        </button>
      )}
      <button
        onClick={() => navigate(`/incidencias?nueva=${lote.id}`)}
        title="Añadir una incidencia a este lote"
        className="flex-1 flex items-center justify-center gap-1.5 min-w-0 py-2 px-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
      >
        <Plus className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Incidencia</span>
      </button>
    </div>
  ) : (
    <button
      onClick={() => setModal('incidencias')}
      disabled={numIncidencias === 0}
      title={numIncidencias === 0 ? 'Sin incidencias durante la programación' : 'Incidencias registradas durante la programación'}
      className="flex items-stretch min-w-0 text-xs font-semibold text-slate-200 bg-slate-800/70 hover:bg-slate-700 border border-slate-600 rounded-lg overflow-hidden transition-colors disabled:opacity-40 disabled:hover:bg-slate-800/70"
    >
      <span className={`basis-[30%] shrink-0 flex items-center justify-center gap-1 border-r border-slate-600 ${numIncidencias > 0 ? 'text-amber-300' : ''}`}>
        <Eye className="w-3.5 h-3.5" />
        {numIncidencias > 0 && numIncidencias}
      </span>
      <span className="flex-1 py-2 px-2 truncate">Incidencias</span>
    </button>
  )

  const botonesInferiores = [
    tieneHistorialDeFases && (
      <button key="fases" onClick={() => setModal('fases')} className={contorno}>
        Fases
      </button>
    ),
    lote.escaneo_url && (
      <button key="escaneo" onClick={() => window.open(lote.escaneo_url, '_blank', 'noopener,noreferrer')} className={contorno}>
        Escaneo
      </button>
    ),
    <button key="imprimir" onClick={handleImprimir} disabled={imprimiendo} className={contorno}>
      {imprimiendo ? 'Generando...' : 'Imprimir'}
    </button>,
    // En producción ocupa dos huecos, como en el tablero del taller
    botonIncidencias && (
      <div key="incidencias" className={`grid ${tieneHistorialDeFases ? 'col-span-2' : ''}`}>{botonIncidencias}</div>
    ),
    veNotas && escribeNotas && (
      <button key="nota" onClick={() => setNotasAbiertas(true)} className={contorno}>
        <span className="truncate">Añadir nota</span>
      </button>
    ),
  ].filter(Boolean)

  const columnas = botonesInferiores.length > 2 ? 'grid-cols-3' : 'grid-cols-2'
  const ultimaNota = lote.notas.at(-1)
  const palabrasCodigo = lote.codigo.trim().split(/\s+/)
  const codigoBase = palabrasCodigo.slice(0, 2).join(' ')
  const codigoExtra = palabrasCodigo.slice(2).join(' ')

  return (
    <>
      <div
        ref={ref}
        style={estiloArrastre}
        className={`siempre-oscuro relative h-full flex flex-col bg-slate-900 border border-slate-800 rounded-xl p-5 animar-entrada ${destacado ? 'animar-destacado border-amber-400/60' : ''}`}
      >
        {/* Cabecera: código y estado */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            {arrastre && (
              <button
                {...arrastre}
                title="Arrastrar para cambiar la prioridad"
                className="-ml-1.5 p-0.5 text-slate-600 hover:text-slate-300 cursor-grab active:cursor-grabbing touch-none"
              >
                <GripVertical className="w-4 h-4" />
              </button>
            )}

            {editandoCodigo ? (
              <form onSubmit={handleGuardarCodigo} className="flex items-center gap-1 min-w-0">
                <input
                  autoFocus
                  value={codigoEditado}
                  onChange={(e) => setCodigoEditado(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setEditandoCodigo(false)}
                  className="min-w-0 w-40 bg-slate-950 border border-slate-700 text-sm text-slate-50 rounded-md px-2 py-0.5 focus:outline-none focus:border-slate-500"
                />
                <button type="submit" disabled={guardandoCodigo} title="Guardar" className="p-1 text-emerald-400 hover:text-emerald-300 disabled:opacity-50">
                  <Check className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setEditandoCodigo(false)} title="Cancelar" className="p-1 text-slate-400 hover:text-slate-50">
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {/* Las dos primeras palabras ("26LOTE 51/02_5") no se parten nunca */}
                  <p className="text-sm font-bold text-slate-50 whitespace-nowrap">{codigoBase}</p>
                  {puedeEditarCodigo && (
                  <button
                    onClick={() => {
                      setCodigoEditado(lote.codigo)
                      setEditandoCodigo(true)
                    }}
                    title="Editar código"
                    className="p-0.5 text-slate-500 hover:text-slate-200 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                </div>
                {/* Lo que se escribió detrás del código, debajo y en gris */}
                {codigoExtra && <p className="mt-0.5 text-xs text-slate-400 break-words">{codigoExtra}</p>}
              </div>
            )}
          </div>

          <span className={`shrink-0 flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${estilo.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${estilo.dot}`} />
            {estilo.label}
          </span>
        </div>

        {/* Datos en dos columnas (ocupan el espacio libre; las acciones quedan siempre abajo) */}
        <div className="flex-1 mt-4 grid grid-cols-2 content-start gap-x-4 gap-y-1.5 text-xs">
          <Dato etiqueta="Creó" title={fechaCompleta(lote.created_at)}>{lote.creador_nombre}</Dato>
          {lote.programador_nombre ? (
            <Dato
              etiqueta={lote.estado === 'programando' ? 'Programando' : 'Programó'}
              title={lote.fecha_inicio_programacion ? `Desde ${fechaCompleta(lote.fecha_inicio_programacion)}` : undefined}
            >
              {lote.programador_nombre}
            </Dato>
          ) : (
            <span />
          )}
          {lote.fecha_finalizacion && (
            <Dato etiqueta="Programado el" title={fechaCompleta(lote.fecha_finalizacion)}>{fechaCorta(lote.fecha_finalizacion)}</Dato>
          )}
          {lote.puesto != null && !enProduccion && <Dato etiqueta="Puesto">{lote.puesto}</Dato>}
          {lote.involucrados.length > 0 && (
            <Dato etiqueta="Involucrados">{lote.involucrados.map((u) => u.nombre).join(', ')}</Dato>
          )}
          {lote.fecha_completado && (
            <Dato etiqueta="Entregado" title={fechaCompleta(lote.fecha_completado)}>{fechaCorta(lote.fecha_completado)}</Dato>
          )}
          {enProduccion && (
            <p className="col-span-2 flex items-center gap-2 mt-1">
              <span className="text-slate-500">Fase actual:</span>
              <span
                className="px-2.5 py-1 rounded-md text-xs font-bold text-white shadow-sm"
                style={{ backgroundColor: fases.colorFase(lote.fase_actual) }}
              >
                {fases.nombreVisible(lote.fase_actual)}
              </span>
            </p>
          )}
        </div>

        {/* Acciones del estado (la fila se reserva siempre para que todas las tarjetas cuadren) */}
        <div className="mt-4 pt-3 border-t border-slate-300/50 min-h-[3.25rem] flex items-center justify-between gap-2">
          <div>{accionIzquierda}</div>
          <div className="flex flex-wrap items-center justify-end gap-2">{accionesDerecha}</div>
        </div>

        {/* Botones de consulta */}
        <div className={`mt-3 pt-3 border-t border-slate-800 grid ${columnas} gap-2`}>{botonesInferiores}</div>

        {veNotas && (
          <button
            onClick={() => setNotasAbiertas(true)}
            className="mt-3 flex items-center justify-center gap-1.5 min-w-0 text-xs text-slate-500 hover:text-slate-300 transition-colors"
            title={ultimaNota ? ultimaNota.texto : undefined}
          >
            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {ultimaNota
                ? `${lote.notas.length} ${lote.notas.length === 1 ? 'nota' : 'notas'} · ${ultimaNota.autor_nombre}: ${ultimaNota.texto}`
                : escribeNotas ? 'Sin notas · añadir' : 'Sin notas'}
            </span>
          </button>
        )}

        {/* Notas de las fases: se despliegan sobre la propia tarjeta (sin cambiar su altura) */}
        {veNotas && notasAbiertas && (
          <div className="absolute inset-x-0 bottom-0 z-10 max-h-[90%] flex flex-col bg-slate-900 border-t border-slate-700 rounded-b-xl shadow-2xl animar-entrada">
            <button
              onClick={() => setNotasAbiertas(false)}
              className="flex items-center justify-between gap-2 px-5 py-3 text-xs font-semibold text-slate-300 hover:text-slate-50 border-b border-slate-800"
            >
              Notas de las fases{lote.notas.length > 0 && ` (${lote.notas.length})`}
              <ChevronDown className="w-4 h-4" />
            </button>
            <div className="px-5 pb-4 overflow-y-auto">
              <NotasLote
                lote={lote}
                usuarioId={user?.id}
                puedeEscribir={escribeNotas}
                onCrear={onCrearNota}
                onEditar={onEditarNota}
              />
            </div>
          </div>
        )}
      </div>

      {modal === 'fases' && <LoteFasesModal lote={lote} onClose={() => setModal(null)} />}
      {modal === 'deshacer' && (
        <DeshacerFaseModal lote={lote} onClose={() => setModal(null)} onConfirmar={onDeshacerFase} />
      )}
      {modal === 'incidencias' && (
        <IncidenciasLoteModal lote={lote} soloProgramacion={!enProgramacion} onClose={() => setModal(null)} />
      )}
      {modal === 'involucrados' && (
        <InvolucradosModal lote={lote} onClose={() => setModal(null)} onGuardar={onGuardarInvolucrados} />
      )}
    </>
  )
})

export default LoteCard
