import { useState } from 'react'
import { Pencil, Check, X, Trash2, UserPlus, CheckCircle2, FileText, PlayCircle, ArrowRightCircle, History, Archive, FileDown } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { puede, esProgramadorDelLote, puedeEditarCodigoLote } from '../../config/permisos'
import { useFases } from '../../context/fasesContexto'
import { generarInformeLotePdf } from '../../utils/generarInformeLotePdf'
import LoteFasesModal from './LoteFasesModal'

const obtenerEstadoVisual = (lote, nombresFases) => {
  if (lote.estado === 'pendiente') {
    return { label: 'Pendiente', dot: 'bg-red-500', color: 'text-red-400 bg-red-500/10 border-red-500/20' }
  }

  if (lote.estado === 'programando') {
    return { label: 'Programando', dot: 'bg-yellow-400', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' }
  }

  if (lote.estado === 'finalizada') {
    return { label: 'Entregada', dot: 'bg-emerald-400', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' }
  }

  if (!lote.fase_actual) {
    return { label: 'Programado', dot: 'bg-orange-400', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' }
  }

  const indiceAlmacen = nombresFases.indexOf('Almacén')
  const indiceFaseActual = nombresFases.indexOf(lote.fase_actual)

  if (indiceAlmacen !== -1 && indiceFaseActual >= indiceAlmacen) {
    return { label: 'En almacén', dot: 'bg-teal-400', color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' }
  }

  return { label: 'En producción', dot: 'bg-purple-400', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' }
}

const LoteCard = ({ lote, onAutoasignar, onFinalizar, onEliminar, onLanzarProduccion, onAvanzarFase, onArchivar, onEditarCodigo }) => {
  const { user, profile } = useAuth()
  const fases = useFases()
  const [editandoCodigo, setEditandoCodigo] = useState(false)
  const [codigoEditado, setCodigoEditado] = useState(lote.codigo)
  const [guardandoCodigo, setGuardandoCodigo] = useState(false)
  const [lanzando, setLanzando] = useState(false)
  const [avanzando, setAvanzando] = useState(false)
  const [archivando, setArchivando] = useState(false)
  const [generandoInforme, setGenerandoInforme] = useState(false)
  const [mostrarFases, setMostrarFases] = useState(false)

  const estado = obtenerEstadoVisual(lote, fases.nombres)
  const rol = profile?.role
  const esMio = esProgramadorDelLote(lote, user?.id)
  const puedeAvanzarFase = puede(rol, 'lote:avanzar_fase')
  const puedeArchivar = puede(rol, 'lote:archivar')

  const enProduccion = lote.fase_actual != null && lote.estado !== 'finalizada'
  const tieneHistorialDeFases = lote.fase_actual != null || lote.estado === 'finalizada'

  const textoFaseActual = lote.estado === 'finalizada' ? 'Terminada' : fases.nombreVisible(lote.fase_actual)
  const puedeEditarCodigo = puedeEditarCodigoLote(rol, lote, user?.id)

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

  const handleVerEscaneo = () => {
    window.open(lote.escaneo_url, '_blank', 'noopener,noreferrer')
  }

  const handleLanzar = async () => {
    setLanzando(true)
    await onLanzarProduccion(lote)
    setLanzando(false)
  }

  const handleAvanzar = async () => {
    setAvanzando(true)
    await onAvanzarFase(lote)
    setAvanzando(false)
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

  const handleDescargarInforme = async () => {
    setGenerandoInforme(true)
    try {
      await generarInformeLotePdf(lote, fases)
    } catch (err) {
      alert(`No se pudo generar el informe: ${err.message}`)
    } finally {
      setGenerandoInforme(false)
    }
  }

  return (
    <>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          {editandoCodigo ? (
            <form onSubmit={handleGuardarCodigo} className="flex items-center gap-1 min-w-0">
              <input
                autoFocus
                value={codigoEditado}
                onChange={(e) => setCodigoEditado(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setEditandoCodigo(false)}
                className="min-w-0 w-40 bg-slate-950 border border-slate-700 text-sm text-white rounded-md px-2 py-0.5 focus:outline-none focus:border-slate-500"
              />
              <button type="submit" disabled={guardandoCodigo} title="Guardar" className="p-1 text-emerald-400 hover:text-emerald-300 disabled:opacity-50">
                <Check className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setEditandoCodigo(false)} title="Cancelar" className="p-1 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{lote.codigo}</p>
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
          )}
          <span className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${estado.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${estado.dot}`} />
            {estado.label}
          </span>
        </div>

        <div className="space-y-1 text-xs text-slate-400 mb-4">
          <p><span className="text-slate-500">Creó:</span> {lote.creador_nombre}</p>
          {lote.programador_nombre && (
            <p><span className="text-slate-500">Programando:</span> {lote.programador_nombre}</p>
          )}
          {lote.fecha_finalizacion && (
            <p><span className="text-slate-500">Programado el:</span> {new Date(lote.fecha_finalizacion).toLocaleDateString('es-ES')}</p>
          )}
          {lote.puesto != null && !enProduccion && (
            <p><span className="text-slate-500">Puesto en estantería:</span> {lote.puesto}</p>
          )}
          {lote.fase_actual && (
            <p className="text-purple-400">
              <span className="text-slate-500">Fase actual:</span> {textoFaseActual}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lote.estado === 'pendiente' && puede(rol, 'lote:eliminar') && (
            <button
              onClick={() => onEliminar(lote.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar
            </button>
          )}

          {lote.estado === 'pendiente' && puede(rol, 'lote:tomar') && (
            <button
              onClick={() => onAutoasignar(lote.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors ml-auto"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Me la pido
            </button>
          )}

          {lote.estado === 'programando' && esMio && puede(rol, 'lote:finalizar_programacion') && (
            <button
              onClick={() => onFinalizar(lote)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors ml-auto"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Finalizar
            </button>
          )}

          {/* Lanzar a producción: saca el lote de la estantería y lo pone en la primera fase */}
          {lote.estado === 'programado' && !lote.fase_actual && puede(rol, 'lote:lanzar') && (
            <button
              onClick={handleLanzar}
              disabled={lanzando}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 rounded-lg transition-colors ml-auto"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              {lanzando ? 'Lanzando...' : 'Lanzar a producción'}
            </button>
          )}

          {/* Avanzar fase: jefe_turno o jefe_procesos */}
          {enProduccion && puedeAvanzarFase && (
            <button
              onClick={handleAvanzar}
              disabled={avanzando}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 rounded-lg transition-colors ml-auto"
            >
              <ArrowRightCircle className="w-3.5 h-3.5" />
              {avanzando ? 'Guardando...' : `Finalizar ${lote.fase_actual}`}
            </button>
          )}

          {/* Archivar: jefe_seccion o jefe_procesos */}
          {lote.estado === 'finalizada' && !lote.archivado && puedeArchivar && (
            <button
              onClick={handleArchivar}
              disabled={archivando}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors ml-auto"
            >
              <Archive className="w-3.5 h-3.5" />
              {archivando ? 'Generando informe...' : 'Archivar'}
            </button>
          )}

          {lote.archivado && (
            <button
              onClick={handleDescargarInforme}
              disabled={generandoInforme}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors ml-auto"
            >
              <FileDown className="w-3.5 h-3.5" />
              {generandoInforme ? 'Generando...' : 'Informe'}
            </button>
          )}

          {tieneHistorialDeFases && (
            <button
              onClick={() => setMostrarFases(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <History className="w-3.5 h-3.5" />
              Ver fases
            </button>
          )}

          {lote.escaneo_url && (
            <button
              onClick={handleVerEscaneo}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Ver escaneo
            </button>
          )}
        </div>
      </div>

      {mostrarFases && (
        <LoteFasesModal lote={lote} onClose={() => setMostrarFases(false)} />
      )}
    </>
  )
}

export default LoteCard