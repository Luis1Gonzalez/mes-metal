import { forwardRef, useState } from 'react'
import {
  Pencil, Check, X, Trash2, UserPlus, Users, CheckCircle2, FileText, PlayCircle, ArrowRightCircle,
  History, Archive, FileDown, Undo2, MessageSquare, GripVertical, AlertTriangle,
} from 'lucide-react'
import { useAuth } from '../../context/authContexto'
import { puede, esProgramadorDelLote, puedeEditarCodigoLote } from '../../config/permisos'
import { useFases } from '../../context/fasesContexto'
import { generarInformeLotePdf } from '../../utils/generarInformeLotePdf'
import { fechaLegible, fechaCompleta } from '../../utils/fechas'
import BotonMantenerPulsado from '../BotonMantenerPulsado'
import LoteFasesModal from './LoteFasesModal'
import DeshacerFaseModal from './DeshacerFaseModal'
import InvolucradosModal from './InvolucradosModal'
import NotasLote from './NotasLote'
import IncidenciasLoteModal from './IncidenciasLoteModal'

const ESTADOS_VISUALES = {
  pendiente: { label: 'Pendiente', dot: 'bg-red-500', color: 'text-red-400 bg-red-500/10 border-red-500/20' },
  programando: { label: 'Programando', dot: 'bg-yellow-400', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  finalizada: { label: 'Entregada', dot: 'bg-emerald-400', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  estanteria: { label: 'En estantería', dot: 'bg-orange-400', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  almacen: { label: 'En almacén', dot: 'bg-teal-400', color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' },
  produccion: { label: 'En producción', dot: 'bg-purple-400', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
}

const obtenerEstadoVisual = (lote, nombresFases) => {
  if (lote.estado !== 'programado') return ESTADOS_VISUALES[lote.estado]
  if (!lote.fase_actual) return ESTADOS_VISUALES.estanteria

  const indiceAlmacen = nombresFases.indexOf('Almacén')
  const indiceFaseActual = nombresFases.indexOf(lote.fase_actual)
  return indiceAlmacen !== -1 && indiceFaseActual >= indiceAlmacen ? ESTADOS_VISUALES.almacen : ESTADOS_VISUALES.produccion
}

const Dato = ({ etiqueta, children, title }) => (
  <p title={title}>
    <span className="text-slate-500">{etiqueta}:</span> {children}
  </p>
)

const botonBase = 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors'
const botonSecundario = `${botonBase} text-slate-300 hover:text-slate-50 bg-slate-800 hover:bg-slate-700 disabled:opacity-50`

const LoteCard = forwardRef(function LoteCard(
  {
    lote, destacado = false, arrastre = null, estiloArrastre,
    onAutoasignar, onFinalizar, onEliminar, onLanzarProduccion, onAvanzarFase, onArchivar,
    onEditarCodigo, onDeshacerFase, onGuardarInvolucrados, onCrearNota, onEditarNota,
  },
  ref
) {
  const { user, profile } = useAuth()
  const fases = useFases()
  const [editandoCodigo, setEditandoCodigo] = useState(false)
  const [codigoEditado, setCodigoEditado] = useState(lote.codigo)
  const [guardandoCodigo, setGuardandoCodigo] = useState(false)
  const [lanzando, setLanzando] = useState(false)
  const [avanzando, setAvanzando] = useState(false)
  const [archivando, setArchivando] = useState(false)
  const [generandoInforme, setGenerandoInforme] = useState(false)
  const [modal, setModal] = useState(null) // 'fases' | 'deshacer' | 'involucrados' | 'incidencias'
  const [mostrarNotas, setMostrarNotas] = useState(false)

  const rol = profile?.role
  const estado = obtenerEstadoVisual(lote, fases.nombres)
  const esMio = esProgramadorDelLote(lote, user?.id)
  const enProduccion = lote.fase_actual != null && lote.estado !== 'finalizada'
  const tieneHistorialDeFases = lote.fase_actual != null || lote.estado === 'finalizada'
  const puedeEditarCodigo = puedeEditarCodigoLote(rol, lote, user?.id)
  const puedeDeshacer = tieneHistorialDeFases && !lote.archivado && puede(rol, 'lote:deshacer_fase')
  const veNotas = puede(rol, 'lote:notas')

  // Texto del botón de avance: en la primera fase (lanzado, aún sin empezar)
  // es "Empezar <siguiente>"; en las demás, "Finalizar <actual>"
  const indiceFase = fases.nombres.indexOf(lote.fase_actual)
  const textoAvance =
    indiceFase === 0 && fases.nombres[1]
      ? `Empezar ${fases.nombreVisible(fases.nombres[1])}`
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

  const handleDescargarInforme = conEstado(setGenerandoInforme, async () => {
    try {
      await generarInformeLotePdf(lote, fases)
    } catch (err) {
      alert(`No se pudo generar el informe: ${err.message}`)
    }
  })

  return (
    <>
      <div
        ref={ref}
        style={estiloArrastre}
        className={`bg-slate-900 border border-slate-800 rounded-xl p-5 animar-entrada ${destacado ? 'animar-destacado border-amber-400/60' : ''}`}
      >
        {/* Cabecera: código, estado y fase */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 min-w-0">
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
              <>
                <p className="text-sm font-semibold text-slate-50 truncate">{lote.codigo}</p>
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
              </>
            )}
          </div>

          <span className={`shrink-0 flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${estado.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${estado.dot}`} />
            {estado.label}
          </span>
        </div>

        {enProduccion && (
          <span
            className="inline-block mb-3 px-2.5 py-1 rounded-md text-xs font-bold text-white shadow-sm"
            style={{ backgroundColor: fases.colorFase(lote.fase_actual) }}
          >
            {fases.nombreVisible(lote.fase_actual)}
          </span>
        )}

        {/* Datos */}
        <div className="space-y-1 text-xs text-slate-400 mb-4">
          <Dato etiqueta="Creó" title={fechaCompleta(lote.created_at)}>
            {lote.creador_nombre} · {fechaLegible(lote.created_at)}
          </Dato>
          {lote.programador_nombre && (
            <Dato etiqueta={lote.estado === 'programando' ? 'Programando' : 'Programó'} title={fechaCompleta(lote.fecha_inicio_programacion)}>
              {lote.programador_nombre}
              {lote.estado === 'programando' && lote.fecha_inicio_programacion && ` · desde ${fechaLegible(lote.fecha_inicio_programacion)}`}
            </Dato>
          )}
          {lote.involucrados.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-slate-500">Con:</span>
              {lote.involucrados.map((u) => (
                <span key={u.id} className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20">
                  {u.nombre}
                </span>
              ))}
            </div>
          )}
          {lote.fecha_finalizacion && (
            <Dato etiqueta="Programado" title={fechaCompleta(lote.fecha_finalizacion)}>
              {fechaLegible(lote.fecha_finalizacion)}
            </Dato>
          )}
          {lote.puesto != null && !enProduccion && <Dato etiqueta="Puesto en estantería">{lote.puesto}</Dato>}
          {lote.fecha_completado && (
            <Dato etiqueta="Entregado" title={fechaCompleta(lote.fecha_completado)}>
              {fechaLegible(lote.fecha_completado)}
            </Dato>
          )}
        </div>

        {/* Acciones */}
        <div className="flex flex-wrap items-center gap-2">
          {lote.estado === 'pendiente' && puede(rol, 'lote:eliminar') && (
            <button
              onClick={() => onEliminar(lote.id)}
              className={`${botonBase} font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar
            </button>
          )}

          {lote.estado === 'pendiente' && puede(rol, 'lote:tomar') && (
            <button onClick={() => onAutoasignar(lote.id)} className={`${botonBase} text-white bg-blue-600 hover:bg-blue-500 ml-auto`}>
              <UserPlus className="w-3.5 h-3.5" />
              Me la pido
            </button>
          )}

          {lote.estado === 'programando' && esMio && puede(rol, 'lote:involucrar') && (
            <button onClick={() => setModal('involucrados')} className={botonSecundario}>
              <Users className="w-3.5 h-3.5" />
              Involucrar
            </button>
          )}

          {lote.estado === 'programando' && esMio && puede(rol, 'lote:finalizar_programacion') && (
            <button onClick={() => onFinalizar(lote)} className={`${botonBase} text-white bg-emerald-600 hover:bg-emerald-500 ml-auto`}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Finalizar
            </button>
          )}

          {lote.estado === 'programado' && !lote.fase_actual && puede(rol, 'lote:lanzar') && (
            <button
              onClick={conEstado(setLanzando, () => onLanzarProduccion(lote))}
              disabled={lanzando}
              className={`${botonBase} text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 ml-auto`}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              {lanzando ? 'Lanzando...' : 'Lanzar a producción'}
            </button>
          )}

          {puedeDeshacer && (
            <BotonMantenerPulsado
              onCompletado={() => setModal('deshacer')}
              title="Mantén pulsado para deshacer la última fase"
              className={`${botonBase} text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30`}
            >
              <Undo2 className="w-3.5 h-3.5" />
              Deshacer
            </BotonMantenerPulsado>
          )}

          {enProduccion && puede(rol, 'lote:avanzar_fase') && (
            <button
              onClick={conEstado(setAvanzando, () => onAvanzarFase(lote))}
              disabled={avanzando}
              className={`${botonBase} text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 ml-auto`}
            >
              <ArrowRightCircle className="w-3.5 h-3.5" />
              {avanzando ? 'Guardando...' : textoAvance}
            </button>
          )}

          {lote.estado === 'finalizada' && !lote.archivado && puede(rol, 'lote:archivar') && (
            <button onClick={handleArchivar} disabled={archivando} className={`${botonSecundario} ml-auto`}>
              <Archive className="w-3.5 h-3.5" />
              {archivando ? 'Generando informe...' : 'Archivar'}
            </button>
          )}

          {lote.archivado && (
            <button onClick={handleDescargarInforme} disabled={generandoInforme} className={`${botonSecundario} ml-auto`}>
              <FileDown className="w-3.5 h-3.5" />
              {generandoInforme ? 'Generando...' : 'Informe'}
            </button>
          )}

          {tieneHistorialDeFases && (
            <button onClick={() => setModal('fases')} className={botonSecundario}>
              <History className="w-3.5 h-3.5" />
              Ver fases
            </button>
          )}

          {lote.escaneo_url && (
            <button onClick={() => window.open(lote.escaneo_url, '_blank', 'noopener,noreferrer')} className={botonSecundario}>
              <FileText className="w-3.5 h-3.5" />
              Ver escaneo
            </button>
          )}

          {puede(rol, 'seccion:incidencias') && (
            <button
              onClick={() => setModal('incidencias')}
              className={`${botonSecundario} ${lote.num_incidencias > 0 ? 'text-amber-300' : ''}`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Incidencias{lote.num_incidencias > 0 && ` (${lote.num_incidencias})`}
            </button>
          )}

          {veNotas && (
            <button
              onClick={() => setMostrarNotas((v) => !v)}
              className={`${botonSecundario} ${mostrarNotas ? 'ring-1 ring-slate-600' : ''}`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Notas{lote.notas.length > 0 && ` (${lote.notas.length})`}
            </button>
          )}
        </div>

        {veNotas && mostrarNotas && (
          <NotasLote
            lote={lote}
            usuarioId={user?.id}
            puedeEscribir={!lote.archivado}
            onCrear={onCrearNota}
            onEditar={onEditarNota}
          />
        )}
      </div>

      {modal === 'fases' && <LoteFasesModal lote={lote} onClose={() => setModal(null)} />}
      {modal === 'deshacer' && (
        <DeshacerFaseModal lote={lote} onClose={() => setModal(null)} onConfirmar={onDeshacerFase} />
      )}
      {modal === 'incidencias' && <IncidenciasLoteModal lote={lote} onClose={() => setModal(null)} />}
      {modal === 'involucrados' && (
        <InvolucradosModal lote={lote} onClose={() => setModal(null)} onGuardar={onGuardarInvolucrados} />
      )}
    </>
  )
})

export default LoteCard
