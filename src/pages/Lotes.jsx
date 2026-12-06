import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Plus, Loader2, Archive, ArrowLeftCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import { FASES_PRODUCCION } from '../config/fasesProduccion'
import LoteCard from '../components/lotes/LoteCard'
import LoteForm from '../components/lotes/LoteForm'
import FinalizarLoteModal from '../components/lotes/FinalizarLoteModal'
import { prefijoCodigoLote, siguienteCodigoLote } from '../utils/codigoLote'

const DIAS_ANTES_DE_ARCHIVAR = 30

const mapLote = (row) => ({
  id: row.id,
  codigo: row.codigo,
  estado: row.estado,
  creador_nombre: row.creador?.nombre ?? 'Desconocido',
  programador_id: row.programador_id,
  programador_nombre: row.programador?.nombre ?? null,
  fecha_finalizacion: row.fecha_finalizacion,
  puesto: row.puesto,
  escaneo_url: row.escaneo_url,
  fase_actual: row.fase_actual,
  archivado: row.archivado,
})

const ordenarLotes = (lotes) => {
  const prioridad = { pendiente: 0, programando: 0, programado: 1, finalizada: 2 }
  return [...lotes].sort((a, b) => prioridad[a.estado] - prioridad[b.estado])
}

const subirEscaneo = async (archivo) => {
  const nombreArchivo = `${crypto.randomUUID()}-${archivo.name}`

  const { error } = await supabase.storage
    .from('lotes-escaneos')
    .upload(nombreArchivo, archivo)

  if (error) throw error

  const { data } = supabase.storage
    .from('lotes-escaneos')
    .getPublicUrl(nombreArchivo)

  return data.publicUrl
}

const Lotes = () => {
  const navigate = useNavigate()
  const { logout, user, profile } = useAuth()

  const [lotes, setLotes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [vistaArchivados, setVistaArchivados] = useState(false)
  const [loteAFinalizar, setLoteAFinalizar] = useState(null)

  const esJefeTurno = profile?.role === 'jefe_turno'
  const esJefeProcesos = profile?.role === 'jefe_procesos'

  const fechaLimiteArchivado = () => {
    const fecha = new Date()
    fecha.setDate(fecha.getDate() - DIAS_ANTES_DE_ARCHIVAR)
    return fecha.toISOString()
  }

  const cargarLotes = async (archivados) => {
    setCargando(true)
    setError(null)

    let query = supabase
      .from('lotes')
      .select('*, creador:profiles!creado_por(nombre), programador:profiles!programador_id(nombre)')
      .order('created_at', { ascending: false })

    if (archivados) {
      // Archivados: manual (archivado = true) O automático por antigüedad
      query = query.or(
        `archivado.eq.true,and(estado.eq.finalizada,fecha_completado.lt.${fechaLimiteArchivado()})`
      )
    } else {
      // Activos: no archivado manualmente Y no cumple la condición de archivado automático
      query = query
        .eq('archivado', false)
        .or(`estado.neq.finalizada,fecha_completado.gte.${fechaLimiteArchivado()},fecha_completado.is.null`)
    }

    if (profile?.role === 'jefe_turno') {
      query = query.in('estado', ['programado', 'finalizada'])
    }

    const { data, error } = await query

    if (error) {
      setError(error.message)
    } else {
      setLotes(ordenarLotes(data.map(mapLote)))
    }

    setCargando(false)
  }

  useEffect(() => {
    if (!profile) return

    const cargarDatosIniciales = async () => {
      await cargarLotes(vistaArchivados)
    }

    cargarDatosIniciales()
  }, [vistaArchivados, profile])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  // Busca los lotes de hoy (incluidos archivados) y devuelve el siguiente código libre
  const obtenerSiguienteCodigo = async () => {
    const ahora = new Date()
    const { data, error } = await supabase
      .from('lotes')
      .select('codigo')
      .like('codigo', `${prefijoCodigoLote(ahora)}%`)

    if (error) throw error
    return siguienteCodigoLote(data.map((l) => l.codigo), ahora)
  }

  const handleCrearLote = async () => {
    let codigo
    try {
      codigo = await obtenerSiguienteCodigo()
    } catch (err) {
      alert(`No se pudo generar el código del lote: ${err.message}`)
      return
    }

    const { error } = await supabase
      .from('lotes')
      .insert({
        codigo,
        estado: 'pendiente',
        creado_por: user.id,
      })

    if (error) {
      alert(`No se pudo crear el lote: ${error.message}`)
      return
    }

    setMostrarFormulario(false)
    await cargarLotes(vistaArchivados)
  }

  const handleAutoasignar = async (id) => {
    const { error } = await supabase
      .from('lotes')
      .update({
        programador_id: user.id,
        estado: 'programando',
        fecha_inicio_programacion: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) {
      alert(`No se pudo asignar el lote: ${error.message}`)
      return
    }

    await cargarLotes(vistaArchivados)
  }

  const handleConfirmarFinalizacion = async ({ puesto, archivoEscaneo }) => {
    try {
      const escaneoUrl = await subirEscaneo(archivoEscaneo)

      const { error } = await supabase
        .from('lotes')
        .update({
          estado: 'programado',
          fecha_finalizacion: new Date().toISOString(),
          puesto,
          escaneo_url: escaneoUrl,
        })
        .eq('id', loteAFinalizar.id)

      if (error) throw error

      setLoteAFinalizar(null)
      await cargarLotes(vistaArchivados)
    } catch (err) {
      alert(`No se pudo finalizar el lote: ${err.message}`)
    }
  }

  const handleLanzarProduccionTemporal = async (lote) => {
    const confirmado = window.confirm(
      `¿Lanzar el lote ${lote.codigo} a producción? (Acción temporal de prueba, sustituye el escaneo del QR)`
    )
    if (!confirmado) return

    const primeraFase = FASES_PRODUCCION[0]

    const { error: errorUpdate } = await supabase
      .from('lotes')
      .update({ fase_actual: primeraFase, puesto: null })
      .eq('id', lote.id)

    if (errorUpdate) {
      alert(`No se pudo lanzar el lote: ${errorUpdate.message}`)
      return
    }

    const { error: errorHistorial } = await supabase
      .from('lote_fases_historial')
      .insert({
        lote_id: lote.id,
        fase: primeraFase,
        cambiado_por: user.id,
      })

    if (errorHistorial) {
      alert(`El lote se lanzó, pero no se pudo registrar en el historial: ${errorHistorial.message}`)
    }

    await cargarLotes(vistaArchivados)
  }

  const handleAvanzarFase = async (lote) => {
    const indiceActual = FASES_PRODUCCION.indexOf(lote.fase_actual)
    const siguienteFase = FASES_PRODUCCION[indiceActual + 1]

    if (!siguienteFase) {
      const confirmado = window.confirm(
        `¿Confirmas que el lote ${lote.codigo} completó "${lote.fase_actual}" y finaliza todo el proceso?`
      )
      if (!confirmado) return

      const { error } = await supabase
        .from('lotes')
        .update({
          estado: 'finalizada',
          fecha_completado: new Date().toISOString(),
        })
        .eq('id', lote.id)

      if (error) {
        alert(`No se pudo finalizar el lote: ${error.message}`)
        return
      }

      await cargarLotes(vistaArchivados)
      return
    }

    const confirmado = window.confirm(
      `¿Marcar "${lote.fase_actual}" como finalizada? El lote pasará a la fase "${siguienteFase}".`
    )
    if (!confirmado) return

    const { error: errorUpdate } = await supabase
      .from('lotes')
      .update({ fase_actual: siguienteFase })
      .eq('id', lote.id)

    if (errorUpdate) {
      alert(`No se pudo avanzar la fase: ${errorUpdate.message}`)
      return
    }

    const { error: errorHistorial } = await supabase
      .from('lote_fases_historial')
      .insert({
        lote_id: lote.id,
        fase: siguienteFase,
        cambiado_por: user.id,
      })

    if (errorHistorial) {
      alert(`La fase avanzó, pero no se pudo registrar en el historial: ${errorHistorial.message}`)
    }

    await cargarLotes(vistaArchivados)
  }

  const handleArchivar = async (id) => {
    const { error } = await supabase
      .from('lotes')
      .update({ archivado: true })
      .eq('id', id)

    if (error) {
      alert(`No se pudo archivar el lote: ${error.message}`)
      return
    }

    await cargarLotes(vistaArchivados)
  }

  const handleEliminar = async (id) => {
    const confirmado = window.confirm(
      '¿Seguro que quieres eliminar este lote? Esta acción no se puede deshacer y también eliminará todas sus incidencias asociadas.'
    )
    if (!confirmado) return

    const { error } = await supabase
      .from('lotes')
      .delete()
      .eq('id', id)

    if (error) {
      alert(`No se pudo eliminar el lote: ${error.message}`)
      return
    }

    await cargarLotes(vistaArchivados)
  }

  const puestosOcupados = lotes
    .filter((l) => l.puesto != null)
    .map((l) => l.puesto)

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-white">
              {vistaArchivados ? 'Lotes archivados' : 'Lotes'}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {profile?.nombre && (
              <span className="text-sm text-slate-400">{profile.nombre}</span>
            )}

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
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
            obtenerCodigoPropuesto={obtenerSiguienteCodigo}
            onSubmit={handleCrearLote}
            onCancel={() => setMostrarFormulario(false)}
          />
        ) : (
          <>
            <div className="flex justify-end gap-3 mb-6">
              <button
                onClick={() => setVistaArchivados((prev) => !prev)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
              >
                {vistaArchivados ? (
                  <>
                    <ArrowLeftCircle className="w-4 h-4" />
                    Volver a lotes activos
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4" />
                    Ver archivados
                  </>
                )}
              </button>

              {!vistaArchivados && !esJefeTurno && !esJefeProcesos && (
                <button
                  onClick={() => setMostrarFormulario(true)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Crear lote
                </button>
              )}
            </div>

            {vistaArchivados && (
              <p className="text-xs text-slate-500 mb-4">
                Lotes archivados manualmente, o finalizados hace más de {DIAS_ANTES_DE_ARCHIVAR} días. Solo consulta.
              </p>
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

            {!cargando && !error && lotes.length === 0 && (
              <div className="text-center py-16">
                <p className="text-slate-500 text-sm">
                  {vistaArchivados ? 'No hay lotes archivados todavía.' : 'No hay lotes creados todavía.'}
                </p>
              </div>
            )}

            {!cargando && !error && lotes.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {lotes.map((lote) => (
                  <LoteCard
                    key={lote.id}
                    lote={lote}
                    onAutoasignar={handleAutoasignar}
                    onFinalizar={setLoteAFinalizar}
                    onEliminar={handleEliminar}
                    onLanzarProduccionTemporal={handleLanzarProduccionTemporal}
                    onAvanzarFase={handleAvanzarFase}
                    onArchivar={handleArchivar}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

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