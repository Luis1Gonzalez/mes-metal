import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { PlayCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import { FASES_PRODUCCION } from '../config/fasesProduccion'

const LanzarProduccion = () => {
  const { id } = useParams()
  const { user } = useAuth()

  const [lote, setLote] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [lanzando, setLanzando] = useState(false)
  const [lanzadoAhora, setLanzadoAhora] = useState(false)

  const cargarLote = async () => {
    setCargando(true)
    setError(null)

    const { data, error } = await supabase
      .from('lotes')
      .select('id, codigo, estado, fase_actual')
      .eq('id', id)
      .single()

    if (error) {
      setError('No se encontró el lote. Verifica el código QR.')
    } else {
      setLote(data)
    }

    setCargando(false)
  }

  useEffect(() => {
    // Función interna async: así el efecto en sí sigue siendo síncrono
    // (como React exige), pero adentro sí podemos usar await con orden.
    const cargarDatosIniciales = async () => {
      await cargarLote()
    }

    cargarDatosIniciales()
  }, [id])

  const handleLanzar = async () => {
    setLanzando(true)

    const primeraFase = FASES_PRODUCCION[0]

    const { error: errorUpdate } = await supabase
  .from('lotes')
  .update({ fase_actual: primeraFase, puesto: null })
  .eq('id', id)

    if (errorUpdate) {
      alert(`No se pudo lanzar el lote: ${errorUpdate.message}`)
      setLanzando(false)
      return
    }

    const { error: errorHistorial } = await supabase
      .from('lote_fases_historial')
      .insert({
        lote_id: id,
        fase: primeraFase,
        cambiado_por: user.id,
      })

    if (errorHistorial) {
      alert(`El lote se lanzó, pero no se pudo registrar en el historial: ${errorHistorial.message}`)
    }

    setLanzando(false)
    setLanzadoAhora(true)
  }

  if (cargando) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-red-400 text-sm">{error}</p>
        <Link to="/lotes" className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Volver a Lotes
        </Link>
      </div>
    )
  }

  const yaEstabaLanzado = lote.fase_actual !== null

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-6">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-5">
        <p className="text-xs text-slate-500 uppercase tracking-wide">Lanzar a producción</p>
        <h1 className="text-2xl font-bold text-white">{lote.codigo}</h1>

        {lanzadoAhora ? (
          <div className="space-y-3">
            <p className="text-emerald-400 text-sm font-medium">
              ✓ Lote lanzado a producción correctamente.
            </p>
            <p className="text-slate-400 text-sm">
              Fase actual: <span className="text-white font-medium">{FASES_PRODUCCION[0]}</span>
            </p>
          </div>
        ) : yaEstabaLanzado ? (
          <p className="text-slate-400 text-sm">
            Este lote ya está en producción. Fase actual:{' '}
            <span className="text-white font-medium">{lote.fase_actual}</span>
          </p>
        ) : lote.estado !== 'programado' ? (
          <p className="text-amber-400 text-sm">
            Este lote todavía no está listo para lanzarse a producción (estado actual: {lote.estado}).
          </p>
        ) : (
          <>
            <p className="text-slate-400 text-sm">
              ¿Confirmas que este lote entra ahora a la cadena de producción?
            </p>
            <button
              onClick={handleLanzar}
              disabled={lanzando}
              className="flex items-center justify-center gap-2 w-full px-5 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 rounded-lg transition-colors"
            >
              <PlayCircle className="w-5 h-5" />
              {lanzando ? 'Lanzando...' : 'Sí, lanzar a producción'}
            </button>
          </>
        )}

        <Link to="/lotes" className="flex items-center justify-center gap-2 text-slate-500 hover:text-white text-sm transition-colors pt-2">
          <ArrowLeft className="w-4 h-4" />
          Volver a Lotes
        </Link>
      </div>
    </div>
  )
}

export default LanzarProduccion