import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Loader2, Plus } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { supabase } from '../lib/supabaseClient'
import PiezaCard from '../components/piezas/PiezaCard'
import PiezaDetailModal from '../components/piezas/PiezaDetailModal'
import PiezaForm from '../components/piezas/PiezaForm'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

const subirArchivo = async (archivo, prefijo) => {
  const nombreArchivo = `${prefijo}/${crypto.randomUUID()}-${archivo.name}`

  const { error } = await supabase.storage
    .from('piezas-estandar')
    .upload(nombreArchivo, archivo)

  if (error) throw error

  const { data } = supabase.storage
    .from('piezas-estandar')
    .getPublicUrl(nombreArchivo)

  return data.publicUrl
}

const PiezasEstandar = () => {
  const navigate = useNavigate()
  const { logout } = useAuth()

  const [piezas, setPiezas] = useState([])
  const [cargando, setCargando] = useState(true)

  const [piezaSeleccionada, setPiezaSeleccionada] = useState(null)
  const [formularioActivo, setFormularioActivo] = useState(null)

  const cargarPiezas = async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('piezas_estandar')
      .select('*')
      .order('nombre')

    if (!error) setPiezas(data)
    setCargando(false)
  }

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      await cargarPiezas()
    }

    cargarDatosIniciales()
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleGuardarPieza = async ({ archivoPlano, archivoPrograma, archivoImagen, archivoXml, archivoZip, ...datos }) => {
    try {
      const esEdicion = formularioActivo && formularioActivo !== 'nuevo'

      const actualizacion = { ...datos }

      if (archivoPlano) {
        actualizacion.plano_url = await subirArchivo(archivoPlano, 'planos')
      }
      if (archivoPrograma) {
        actualizacion.programa_cnc_url = await subirArchivo(archivoPrograma, 'programas')
      }
      if (archivoImagen) {
        actualizacion.imagen_url = await subirArchivo(archivoImagen, 'imagenes')
      }
      if (archivoXml) {
        actualizacion.xml_url = await subirArchivo(archivoXml, 'xml')
      }
      if (archivoZip) {
        actualizacion.zip_url = await subirArchivo(archivoZip, 'zip')
      }

      const { error } = esEdicion
        ? await supabase.from('piezas_estandar').update(actualizacion).eq('id', formularioActivo.id)
        : await supabase.from('piezas_estandar').insert(actualizacion)

      if (error) throw error

      setFormularioActivo(null)
      setPiezaSeleccionada(null)
      await cargarPiezas()
    } catch (err) {
      alert(`No se pudo guardar la pieza: ${err.message}`)
    }
  }

  const handleEliminarPieza = async (id) => {
    const confirmado = window.confirm('¿Eliminar esta pieza estándar? Esta acción no se puede deshacer.')
    if (!confirmado) return

    const { error } = await supabase.from('piezas_estandar').delete().eq('id', id)

    if (error) {
      alert(`No se pudo eliminar: ${error.message}`)
      return
    }

    setPiezaSeleccionada(null)
    await cargarPiezas()
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-slate-50">Piezas Estándar</h1>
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

      <main className="max-w-6xl mx-auto px-6 py-8">
        {formularioActivo ? (
          <PiezaForm
            piezaInicial={formularioActivo === 'nuevo' ? null : formularioActivo}
            onSubmit={handleGuardarPieza}
            onCancel={() => setFormularioActivo(null)}
          />
        ) : (
          <>
            <div className="flex justify-end mb-6">
              <button
                onClick={() => setFormularioActivo('nuevo')}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Agregar pieza
              </button>
            </div>

            {cargando ? (
              <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                <Loader2 className="w-5 h-5 animate-spin" />
                Cargando piezas...
              </div>
            ) : piezas.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-slate-500 text-sm">No hay piezas estándar registradas todavía.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {piezas.map((pieza) => (
                  <PiezaCard
                    key={pieza.id}
                    pieza={pieza}
                    onClick={() => setPiezaSeleccionada(pieza)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {piezaSeleccionada && !formularioActivo && (
        <PiezaDetailModal
          pieza={piezaSeleccionada}
          onClose={() => setPiezaSeleccionada(null)}
          onEditar={(pieza) => {
            setFormularioActivo(pieza)
          }}
          onEliminar={handleEliminarPieza}
        />
      )}
    </div>
  )
}

export default PiezasEstandar