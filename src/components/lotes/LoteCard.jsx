import { useState } from 'react'
import { Trash2, UserPlus, CheckCircle2, FileText, QrCode, Loader2, PlayCircle, ArrowRightCircle, History, Archive, FileDown } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { generarChecklistPdf } from '../../utils/generarChecklistPdf'
import { generarInformeLotePdf } from '../../utils/generarInformeLotePdf'
import { FASES_PRODUCCION } from '../../config/fasesProduccion'
import LoteFasesModal from './LoteFasesModal'

const obtenerEstadoVisual = (lote) => {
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

  const indiceMontaje = FASES_PRODUCCION.indexOf('Montaje')
  const indiceFaseActual = FASES_PRODUCCION.indexOf(lote.fase_actual)

  if (indiceFaseActual > indiceMontaje) {
    return { label: 'En almacén', dot: 'bg-teal-400', color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' }
  }

  return { label: 'En producción', dot: 'bg-purple-400', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' }
}

const LoteCard = ({ lote, onAutoasignar, onFinalizar, onEliminar, onLanzarProduccionTemporal, onAvanzarFase, onArchivar }) => {
  const { user, profile } = useAuth()
  const [generandoChecklist, setGenerandoChecklist] = useState(false)
  const [lanzando, setLanzando] = useState(false)
  const [avanzando, setAvanzando] = useState(false)
  const [archivando, setArchivando] = useState(false)
  const [generandoInforme, setGenerandoInforme] = useState(false)
  const [mostrarFases, setMostrarFases] = useState(false)

  const estado = obtenerEstadoVisual(lote)
  const esMio = lote.programador_id === user?.id
  const esProgramador = profile?.role === 'programador'
  const esJefeTurno = profile?.role === 'jefe_turno'
  const esJefeSeccion = profile?.role === 'jefe_seccion'
  const esJefeProcesos = profile?.role === 'jefe_procesos'

  // Quién puede avanzar fases y quién puede archivar, ahora son
  // grupos de roles, no un solo rol exclusivo.
  const puedeAvanzarFase = esJefeTurno || esJefeProcesos
  const puedeArchivar = esJefeSeccion || esJefeProcesos

  const enProduccion = lote.fase_actual != null && lote.estado !== 'finalizada'
  const tieneHistorialDeFases = lote.fase_actual != null || lote.estado === 'finalizada'

  const textoFaseActual = lote.estado === 'finalizada' ? 'Terminada' : lote.fase_actual

  const handleVerEscaneo = () => {
    window.open(lote.escaneo_url, '_blank', 'noopener,noreferrer')
  }

  const handleDescargarChecklist = async () => {
    setGenerandoChecklist(true)
    try {
      await generarChecklistPdf(lote)
    } catch (err) {
      alert(`No se pudo generar el checklist: ${err.message}`)
    } finally {
      setGenerandoChecklist(false)
    }
  }

  const handleLanzarTemporal = async () => {
    setLanzando(true)
    await onLanzarProduccionTemporal(lote)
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
      await generarInformeLotePdf(lote)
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
      await generarInformeLotePdf(lote)
    } catch (err) {
      alert(`No se pudo generar el informe: ${err.message}`)
    } finally {
      setGenerandoInforme(false)
    }
  }

  return (
    <>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-start justify-between mb-3">
          <p className="text-sm font-semibold text-white">{lote.codigo}</p>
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
          {/* Eliminar: no disponible para jefe_procesos */}
          {lote.estado === 'pendiente' && !esJefeProcesos && (
            <button
              onClick={() => onEliminar(lote.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar
            </button>
          )}

          {/* Autoasignarse: no disponible para jefe_procesos */}
          {lote.estado === 'pendiente' && esProgramador && (
  <button
    onClick={() => onAutoasignar(lote.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors ml-auto"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Me la pido
            </button>
          )}

          {lote.estado === 'programando' && esMio && (
            <button
              onClick={() => onFinalizar(lote)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors ml-auto"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Finalizar
            </button>
          )}

          {lote.estado === 'programado' && esProgramador && (
            <button
              onClick={handleDescargarChecklist}
              disabled={generandoChecklist}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:bg-slate-700 rounded-lg transition-colors ml-auto"
            >
              {generandoChecklist ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <QrCode className="w-3.5 h-3.5" />
              )}
              {generandoChecklist ? 'Generando...' : 'Checklist'}
            </button>
          )}

          {/* Lanzar a producción (temporal): no disponible para jefe_procesos */}
          {lote.estado === 'programado' && !lote.fase_actual && esJefeTurno && (
            <button
              onClick={handleLanzarTemporal}
              disabled={lanzando}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-300 bg-purple-500/10 border border-dashed border-purple-500/40 hover:bg-purple-500/20 disabled:opacity-50 rounded-lg transition-colors"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              {lanzando ? 'Lanzando...' : 'Lanzar (temporal)'}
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