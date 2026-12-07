import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Loader2, Pencil, Plus } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { supabase } from '../lib/supabaseClient'
import TorretaView from '../components/herramientas/TorretaView'
import TorretaEditModal from '../components/herramientas/TorretaEditModal'
import MultitoolDetailModal from '../components/herramientas/MultitoolDetailModal'
import InventarioTable from '../components/herramientas/InventarioTable'
import HerramientaForm from '../components/herramientas/HerramientaForm'

const Herramientas = () => {
  const navigate = useNavigate()
  const { logout } = useAuth()

  const [pestana, setPestana] = useState('torreta')

  const [posiciones, setPosiciones] = useState([])
  const [cargandoTorreta, setCargandoTorreta] = useState(true)
  const [mostrarEdicionTorreta, setMostrarEdicionTorreta] = useState(false)
  const [multitoolSeleccionado, setMultitoolSeleccionado] = useState(null)

  const [herramientas, setHerramientas] = useState([])
  const [cargandoInventario, setCargandoInventario] = useState(true)
  const [formularioActivo, setFormularioActivo] = useState(null)

  const cargarTorreta = async () => {
    setCargandoTorreta(true)
    const { data, error } = await supabase
      .from('torreta_posiciones')
      .select('*')

    if (!error) setPosiciones(data)
    setCargandoTorreta(false)
  }

  const cargarInventario = async () => {
    setCargandoInventario(true)
    const { data, error } = await supabase
      .from('herramientas')
      .select('*')
      .order('tipo')
      .order('codigo')

    if (!error) setHerramientas(data)
    setCargandoInventario(false)
  }

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      await Promise.all([cargarTorreta(), cargarInventario()])
    }

    cargarDatosIniciales()
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleVerMultitool = (numero, subPosiciones) => {
    setMultitoolSeleccionado({ numero, subPosiciones })
  }

  const handleGuardarTorreta = async (filas) => {
    const actualizaciones = filas.map((fila) =>
      supabase
        .from('torreta_posiciones')
        .update({
          tipo: fila.tipo.trim() || null,
          es_index: fila.es_index,
          codigo_herramienta: fila.codigo_herramienta.trim() || null,
        })
        .eq('id', fila.id)
    )

    const resultados = await Promise.all(actualizaciones)
    const huboError = resultados.some((r) => r.error)

    if (huboError) {
      alert('Algunas estaciones no se pudieron actualizar. Revisa e inténtalo de nuevo.')
    } else {
      setMostrarEdicionTorreta(false)
      await cargarTorreta()
    }
  }

  const handleGuardarHerramienta = async (datos) => {
    const esEdicion = formularioActivo && formularioActivo !== 'nuevo'

    const { error } = esEdicion
      ? await supabase.from('herramientas').update(datos).eq('id', formularioActivo.id)
      : await supabase.from('herramientas').insert(datos)

    if (error) {
      alert(`No se pudo guardar: ${error.message}`)
      return
    }

    setFormularioActivo(null)
    await cargarInventario()
  }

  const handleEliminarHerramienta = async (id) => {
    const confirmado = window.confirm('¿Eliminar esta herramienta del inventario?')
    if (!confirmado) return

    const { error } = await supabase.from('herramientas').delete().eq('id', id)

    if (error) {
      alert(`No se pudo eliminar: ${error.message}`)
      return
    }

    await cargarInventario()
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-white">Herramientas</h1>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Salir
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-6 flex gap-1">
          <button
            onClick={() => setPestana('torreta')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              pestana === 'torreta'
                ? 'border-amber-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Torreta
          </button>
          <button
            onClick={() => setPestana('inventario')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              pestana === 'inventario'
                ? 'border-amber-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Inventario
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {pestana === 'torreta' && (
          <>
            <div className="flex justify-end mb-6">
              <button
                onClick={() => setMostrarEdicionTorreta(true)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Editar
              </button>
            </div>

            {cargandoTorreta ? (
              <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                <Loader2 className="w-5 h-5 animate-spin" />
                Cargando torreta...
              </div>
            ) : (
              <TorretaView posiciones={posiciones} onVerMultitool={handleVerMultitool} />
            )}
          </>
        )}

        {pestana === 'inventario' && (
          <>
            {formularioActivo ? (
              <HerramientaForm
                herramientaInicial={formularioActivo === 'nuevo' ? null : formularioActivo}
                onSubmit={handleGuardarHerramienta}
                onCancel={() => setFormularioActivo(null)}
              />
            ) : (
              <>
                <div className="flex justify-end mb-6">
                  <button
                    onClick={() => setFormularioActivo('nuevo')}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar herramienta
                  </button>
                </div>

                {cargandoInventario ? (
                  <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Cargando inventario...
                  </div>
                ) : (
                  <InventarioTable
                    herramientas={herramientas}
                    onEditar={setFormularioActivo}
                    onEliminar={handleEliminarHerramienta}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>

      {mostrarEdicionTorreta && (
        <TorretaEditModal
          posiciones={posiciones}
          onClose={() => setMostrarEdicionTorreta(false)}
          onGuardar={handleGuardarTorreta}
        />
      )}

      {multitoolSeleccionado && (
        <MultitoolDetailModal
          numeroEstacion={multitoolSeleccionado.numero}
          subPosiciones={multitoolSeleccionado.subPosiciones}
          onClose={() => setMultitoolSeleccionado(null)}
        />
      )}
    </div>
  )
}

export default Herramientas