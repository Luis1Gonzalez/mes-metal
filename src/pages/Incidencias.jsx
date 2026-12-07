import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Plus, Loader2, Download } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { supabase } from '../lib/supabaseClient'
import IncidenciasList from '../components/incidencias/IncidenciasList'
import IncidenciaFilters from '../components/incidencias/IncidenciaFilters'
import IncidenciaForm from '../components/incidencias/IncidenciaForm'
import IncidenciaModal from '../components/incidencias/IncidenciaModal'

const mapIncidencia = (row) => ({
  id: row.id,
  lote_codigo: row.lotes?.codigo ?? 'Sin lote asignado',
  fecha_reporte: row.fecha_reporte,
  reportado_por: row.reportado?.nombre ?? 'Sin usuario vinculado',
  dibujado: row.dibujado_por,
  responsable: row.responsable,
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
  const { logout, user } = useAuth()

  const [incidencias, setIncidencias] = useState([])
  const [lotes, setLotes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [filtroMes, setFiltroMes] = useState('todos')
  const [filtroDibujado, setFiltroDibujado] = useState('todos')
  const [incidenciaSeleccionada, setIncidenciaSeleccionada] = useState(null)

  const cargarIncidencias = async () => {
    setCargando(true)
    setError(null)

    const { data, error } = await supabase
      .from('incidencias')
      .select('*, lotes(codigo), reportado:profiles!reportado_por(nombre)')
      .order('fecha_reporte', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setIncidencias(data.map(mapIncidencia))
    }

    setCargando(false)
  }

  const cargarLotes = async () => {
    const { data, error } = await supabase
      .from('lotes')
      .select('id, codigo')
      .order('codigo')

    if (!error) {
      setLotes(data)
    }
  }

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      await Promise.all([cargarIncidencias(), cargarLotes()])
    }

    cargarDatosIniciales()
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleAgregarIncidencia = async ({ imagenes, ...datosIncidencia }) => {
    setGuardando(true)

    try {
      const imagenesUrls = await Promise.all(imagenes.map(subirImagen))

      const { error } = await supabase
        .from('incidencias')
        .insert({
          ...datosIncidencia,
          reportado_por: user.id,
          imagenes_urls: imagenesUrls,
        })

      if (error) throw error

      setMostrarFormulario(false)
      await cargarIncidencias()
    } catch (err) {
      alert(`No se pudo guardar la incidencia: ${err.message}`)
    } finally {
      setGuardando(false)
    }
  }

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

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm print:hidden">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-white">Incidencias</h1>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Salir
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 print:hidden">
        {mostrarFormulario ? (
          <IncidenciaForm
            lotes={lotes}
            onSubmit={handleAgregarIncidencia}
            onCancel={() => setMostrarFormulario(false)}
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
              />

              <div className="flex items-center gap-3">
                <button
                  onClick={() => exportarCSV(incidenciasFiltradas)}
                  disabled={incidenciasFiltradas.length === 0}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Exportar CSV
                </button>

                <button
                  onClick={() => setMostrarFormulario(true)}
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
            <div className="flex items-center gap-2 text-white bg-slate-900 border border-slate-800 rounded-lg px-5 py-3">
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
        />
      )}
    </div>
  )
}

export default Incidencias