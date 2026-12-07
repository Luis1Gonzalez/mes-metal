import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Loader2, Plus } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import { SECCIONES } from '../config/secciones'
import { supabase } from '../lib/supabaseClient'
import ChapaStockForm from '../components/chapa/ChapaStockForm'
import ChapaStockTable from '../components/chapa/ChapaStockTable'
import RetalForm from '../components/chapa/RetalForm'
import RetalesAgrupados from '../components/chapa/RetalesAgrupados'

const Chapa = () => {
  const navigate = useNavigate()
  const { logout, profile } = useAuth()
  const rol = profile?.role
  const puedeGestionarStock = puede(rol, 'chapa:gestionar_stock')
  const puedeGestionarRetales = puede(rol, 'chapa:gestionar_retales')
  // Quien solo tiene esta sección (operario) no tiene panel al que volver
  const tienePanel = SECCIONES.filter((s) => puede(rol, s.permiso)).length > 1

  // El operario de punzonadora trabaja sobre todo con retales
  const [pestana, setPestana] = useState(rol === 'operario' ? 'retales' : 'stock')

  const [formatos, setFormatos] = useState([])
  const [cargandoStock, setCargandoStock] = useState(true)
  const [mostrarFormularioStock, setMostrarFormularioStock] = useState(false)

  const [retales, setRetales] = useState([])
  const [cargandoRetales, setCargandoRetales] = useState(true)
  const [mostrarFormularioRetal, setMostrarFormularioRetal] = useState(false)

  const cargarStock = async () => {
    setCargandoStock(true)
    const { data, error } = await supabase
      .from('chapas_stock')
      .select('*')
      .order('material')
      .order('espesor')

    if (!error) setFormatos(data)
    setCargandoStock(false)
  }

  const cargarRetales = async () => {
    setCargandoRetales(true)
    const { data, error } = await supabase
      .from('chapas_retales')
      .select('*')
      .order('created_at', { ascending: false })

    if (!error) setRetales(data)
    setCargandoRetales(false)
  }

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      await Promise.all([cargarStock(), cargarRetales()])
    }

    cargarDatosIniciales()
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleCrearFormato = async (datos) => {
    const { error } = await supabase.from('chapas_stock').insert(datos)

    if (error) {
      alert(`No se pudo guardar: ${error.message}`)
      return
    }

    setMostrarFormularioStock(false)
    await cargarStock()
  }

  const handleEliminarFormato = async (id) => {
    const confirmado = window.confirm('¿Eliminar este formato de chapa?')
    if (!confirmado) return

    const { error } = await supabase.from('chapas_stock').delete().eq('id', id)

    if (error) {
      alert(`No se pudo eliminar: ${error.message}`)
      return
    }

    await cargarStock()
  }

  const handleCrearRetal = async (datos) => {
    const { error } = await supabase.from('chapas_retales').insert(datos)

    if (error) {
      alert(`No se pudo guardar el retal: ${error.message}`)
      return
    }

    setMostrarFormularioRetal(false)
    await cargarRetales()
  }

  const handleEditarCantidadRetal = async (retal) => {
    const respuesta = window.prompt('Nueva cantidad:', retal.cantidad)
    if (respuesta === null) return

    const cantidad = Number(respuesta)
    if (!Number.isInteger(cantidad) || cantidad < 0) {
      alert('La cantidad debe ser un número entero válido.')
      return
    }

    const { error } = await supabase
      .from('chapas_retales')
      .update({ cantidad })
      .eq('id', retal.id)

    if (error) {
      alert(`No se pudo actualizar: ${error.message}`)
      return
    }

    await cargarRetales()
  }

  const handleEliminarRetal = async (id) => {
    const confirmado = window.confirm('¿Eliminar este retal? Esta acción no se puede deshacer.')
    if (!confirmado) return

    const { error } = await supabase.from('chapas_retales').delete().eq('id', id)

    if (error) {
      alert(`No se pudo eliminar: ${error.message}`)
      return
    }

    await cargarRetales()
  }

  // Solo materiales que tengan al menos un formato con cantidad > 0,
  // sin duplicados. Los retales ya existentes no se filtran por esto,
  // solo afecta a las opciones disponibles al crear uno nuevo.
  const materialesConStock = [
  ...new Set(formatos.map((f) => f.material)),
].sort()

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {tienePanel && (
              <Link to="/" className="text-slate-400 hover:text-white transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
            )}
            <h1 className="text-xl font-bold text-white">Chapa</h1>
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
            onClick={() => setPestana('stock')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              pestana === 'stock'
                ? 'border-teal-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Stock
          </button>
          <button
            onClick={() => setPestana('retales')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              pestana === 'retales'
                ? 'border-teal-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Retales
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {pestana === 'stock' && (
          <>
            {mostrarFormularioStock ? (
              <ChapaStockForm
                onSubmit={handleCrearFormato}
                onCancel={() => setMostrarFormularioStock(false)}
              />
            ) : (
              <>
                <div className="flex justify-end mb-6">
                  {puedeGestionarStock && (
                  <button
                    onClick={() => setMostrarFormularioStock(true)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar formato
                  </button>
                  )}
                </div>

                {cargandoStock ? (
                  <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Cargando stock...
                  </div>
                ) : (
                  <ChapaStockTable formatos={formatos} onEliminar={puedeGestionarStock ? handleEliminarFormato : null} />
                )}
              </>
            )}
          </>
        )}

        {pestana === 'retales' && (
          <>
            {mostrarFormularioRetal ? (
              <RetalForm
                materialesDisponibles={materialesConStock}
                onSubmit={handleCrearRetal}
                onCancel={() => setMostrarFormularioRetal(false)}
              />
            ) : (
              <>
                <div className="flex justify-end mb-6">
                  {puedeGestionarRetales && (
                  <button
                    onClick={() => setMostrarFormularioRetal(true)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Nuevo
                  </button>
                  )}
                </div>

                {cargandoRetales ? (
                  <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Cargando retales...
                  </div>
                ) : (
                  <RetalesAgrupados
                    retales={retales}
                    onEditarCantidad={puedeGestionarRetales ? handleEditarCantidadRetal : null}
                    onEliminar={puedeGestionarRetales ? handleEliminarRetal : null}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default Chapa