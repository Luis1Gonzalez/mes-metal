import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, LogOut, Plus, Loader2, Download } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import { supabase } from '../lib/supabaseClient'
import IncidenciasList from '../components/incidencias/IncidenciasList'
import IncidenciaFilters from '../components/incidencias/IncidenciaFilters'
import IncidenciaForm from '../components/incidencias/IncidenciaForm'
import IncidenciaModal from '../components/incidencias/IncidenciaModal'
import IngenierosModal from '../components/incidencias/IngenierosModal'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

const SELECT_INCIDENCIAS = `
  *,
  lotes(codigo),
  reportado:profiles!reportado_por(nombre),
  dibujado:ingenieros!dibujado_por_id(nombre),
  responsable:ingenieros!responsable_id(nombre)
`

const mapIncidencia = (row) => ({
  id: row.id,
  lote_id: row.lote_id,
  lote_codigo: row.lotes?.codigo ?? 'Sin lote asignado',
  fecha_reporte: row.fecha_reporte,
  reportado_por: row.reportado?.nombre ?? 'Sin usuario vinculado',
  reportado_por_id: row.reportado_por,
  dibujado_por_id: row.dibujado_por_id,
  responsable_id: row.responsable_id,
  dibujado: row.dibujado?.nombre ?? '—',
  responsable: row.responsable?.nombre ?? '—',
  tiempo_resolucion_minutos: row.tiempo_resolucion_minutos,
  descripcion: row.descripcion,
  piezas_afectadas: row.piezas_afectadas ?? [],
  imagenes_urls: row.imagenes_urls ?? [],
})

const subirImagen = async (archivo) => {
  const nombreArchivo = `${crypto.randomUUID()}-${archivo.name}`

  const { error: errorSubida } = await supabase.storage
    .from('incidencias')
    .upload(nombreArchivo, archivo)

  if (errorSubida) throw errorSubida

  const { data } = supabase.storage
    .from('incidencias')
    .getPublicUrl(nombreArchivo)

  return data.publicUrl
}

const escaparCelda = (valor) => {
  const texto = String(valor ?? '')
  if (texto.includes(';') || texto.includes('"') || texto.includes('\n')) {
    return `"${texto.replace(/"/g, '""')}"`
  }
  return texto
}

const exportarCSV = (incidencias) => {
  const columnas = [
    'Lote',
    'Fecha',
    'Reportó',
    'Dibujó',
    'Responsable',
    'Tiempo de resolución (min)',
    'Descripción',
    'Piezas afectadas',
  ]

  const filas = incidencias.map((i) => [
    i.lote_codigo,
    i.fecha_reporte.slice(0, 10),
    i.reportado_por,
    i.dibujado,
    i.responsable,
    i.tiempo_resolucion_minutos ?? '',
    i.descripcion,
    i.piezas_afectadas.join(' - '),
  ])

  const contenidoCSV = [
    columnas.join(';'),
    ...filas.map((fila) => fila.map(escaparCelda).join(';')),
  ].join('\n')

  const blob = new Blob(['\uFEFF' + contenidoCSV], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const fecha = new Date().toISOString().slice(0, 10)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `incidencias_${fecha}.csv`
  enlace.click()

  URL.revokeObjectURL(url)
}

const Incidencias = () => {
  const navigate = useNavigate()
  const { logout, profile, user } = useAuth()
  const [parametros, setParametros] = useSearchParams()
  const puedeGestionarIngenieros = puede(profile?.role, 'incidencia:gestionar_ingenieros')

  const [incidencias, setIncidencias] = useState([])
  const [lotes, setLotes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  // null | { modo: 'nuevo', loteId } | { modo: 'editar', incidencia }
  const [formulario, setFormulario] = useState(null)
  const [ingenieros, setIngenieros] = useState([])
  const [mostrarIngenieros, setMostrarIngenieros] = useState(false)
  const [filtroMes, setFiltroMes] = useState('todos')
  const [filtroDibujado, setFiltroDibujado] = useState('todos')
  const [busquedaLote, setBusquedaLote] = useState('')
  const [incidenciaSeleccionada, setIncidenciaSeleccionada] = useState(null)

  const cargarIncidencias = useCallback(async () => {
    setError(null)
    const { data, error } = await supabase
      .from('incidencias')
      .select(SELECT_INCIDENCIAS)
      .order('fecha_reporte', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) setError(error.message)
    else setIncidencias(data.map(mapIncidencia))
    setCargando(false)
    return error ? [] : data.map(mapIncidencia)
  }, [])

  const cargarLotes = useCallback(async () => {
    const { data, error } = await supabase.from('lotes').select('id, codigo').order('created_at', { ascending: false })
    if (!error) setLotes(data)
  }, [])

  const cargarIngenieros = useCallback(async () => {
    const { data, error } = await supabase.from('ingenieros').select('id, nombre, activo').order('nombre')
    if (!error) setIngenieros(data)
  }, [])

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      const [lista] = await Promise.all([cargarIncidencias(), cargarLotes(), cargarIngenieros()])

      // Enlaces desde el tablero de lotes:
      //   ?nueva=<loteId>   abre el formulario con ese lote ya elegido
      //   ?ver=<id>         abre esa incidencia
      const nueva = parametros.get('nueva')
      const ver = parametros.get('ver')
      if (nueva) setFormulario({ modo: 'nuevo', loteId: nueva })
      if (ver) setIncidenciaSeleccionada(lista.find((i) => i.id === ver) ?? null)
      if (nueva || ver) setParametros({}, { replace: true })
    }

    cargarDatosIniciales()
    // Solo al entrar en la página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  // Crear o editar: se suben primero las imágenes nuevas y se guardan junto a las que se conservan
  const handleGuardarIncidencia = async ({ datos, imagenesExistentes, archivosNuevos }) => {
    setGuardando(true)
    try {
      const nuevasUrls = await Promise.all(archivosNuevos.map(subirImagen))
      const fila = { ...datos, imagenes_urls: [...imagenesExistentes, ...nuevasUrls] }

      // Al editar se pide la fila de vuelta: si la RLS no la deja tocar
      // (no es quien la creó), no hay error pero tampoco filas
      const { data, error } =
        formulario.modo === 'editar'
          ? await supabase.from('incidencias').update(fila).eq('id', formulario.incidencia.id).select('id')
          : await supabase.from('incidencias').insert({ ...fila, reportado_por: user.id })

      if (error) throw error
      if (formulario.modo === 'editar' && !data?.length) throw new Error('Solo quien creó la incidencia puede editarla.')
      setFormulario(null)
      await cargarIncidencias()
    } catch (err) {
      alert(`No se pudo guardar la incidencia: ${err.message}`)
    } finally {
      setGuardando(false)
    }
  }

  const handleEditar = (incidencia) => {
    setIncidenciaSeleccionada(null)
    setFormulario({ modo: 'editar', incidencia })
  }

  const handleVerLote = (incidencia) => navigate(`/lotes?lote=${incidencia.lote_id}`)

  const handleEliminarIncidencia = async (id) => {
    const { error } = await supabase
      .from('incidencias')
      .delete()
      .eq('id', id)

    if (error) {
      alert(`No se pudo eliminar la incidencia: ${error.message}`)
      return
    }

    setIncidenciaSeleccionada(null)
    await cargarIncidencias()
  }

  const incidenciasFiltradas = incidencias
    .filter((i) => filtroMes === 'todos' || i.fecha_reporte.slice(0, 7) === filtroMes)
    .filter((i) => filtroDibujado === 'todos' || i.dibujado === filtroDibujado)
    .filter((i) => !busquedaLote.trim() || i.lote_codigo.toLowerCase().includes(busquedaLote.trim().toLowerCase()))

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm print:hidden">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-slate-50">Incidencias</h1>
            <SemanaActual />
          </div>

          <div className="flex items-center gap-3">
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

      <main className="max-w-6xl mx-auto px-6 py-8 print:hidden">
        {formulario ? (
          <IncidenciaForm
            key={formulario.modo === 'editar' ? formulario.incidencia.id : `nueva-${formulario.loteId ?? ''}`}
            lotes={lotes}
            ingenieros={ingenieros}
            incidenciaInicial={formulario.modo === 'editar' ? formulario.incidencia : null}
            loteInicial={formulario.loteId ?? null}
            onGestionarIngenieros={puedeGestionarIngenieros ? () => setMostrarIngenieros(true) : null}
            onSubmit={handleGuardarIncidencia}
            onCancel={() => setFormulario(null)}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <IncidenciaFilters
                incidencias={incidencias}
                filtroMes={filtroMes}
                setFiltroMes={setFiltroMes}
                filtroDibujado={filtroDibujado}
                setFiltroDibujado={setFiltroDibujado}
                busquedaLote={busquedaLote}
                setBusquedaLote={setBusquedaLote}
              />

              <div className="flex items-center gap-3">
                <button
                  onClick={() => exportarCSV(incidenciasFiltradas)}
                  disabled={incidenciasFiltradas.length === 0}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-300 hover:text-slate-50 bg-slate-900 hover:bg-slate-800 border border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Exportar CSV
                </button>

                <button
                  onClick={() => setFormulario({ modo: 'nuevo' })}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Agregar incidencia
                </button>
              </div>
            </div>

            {cargando && (
              <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                <Loader2 className="w-5 h-5 animate-spin" />
                Cargando incidencias...
              </div>
            )}

            {error && (
              <div className="text-center py-16">
                <p className="text-red-400 text-sm">Error al cargar incidencias: {error}</p>
              </div>
            )}

            {!cargando && !error && (
              <IncidenciasList
                incidencias={incidenciasFiltradas}
                onSelectIncidencia={setIncidenciaSeleccionada}
              />
            )}
          </>
        )}

        {guardando && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="flex items-center gap-2 text-slate-50 bg-slate-900 border border-slate-800 rounded-lg px-5 py-3">
              <Loader2 className="w-5 h-5 animate-spin" />
              Guardando incidencia...
            </div>
          </div>
        )}
      </main>

      {incidenciaSeleccionada && (
        <IncidenciaModal
          incidencia={incidenciaSeleccionada}
          onClose={() => setIncidenciaSeleccionada(null)}
          onDelete={handleEliminarIncidencia}
          onEditar={incidenciaSeleccionada.reportado_por_id === user?.id || profile?.role === 'admin' ? handleEditar : null}
          onVerLote={handleVerLote}
        />
      )}

      {mostrarIngenieros && (
        <IngenierosModal ingenieros={ingenieros} onCambio={cargarIngenieros} onClose={() => setMostrarIngenieros(false)} />
      )}
    </div>
  )
}

export default Incidencias