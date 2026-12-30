import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Loader2, Plus } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import { SECCIONES } from '../config/secciones'
import { supabase } from '../lib/supabaseClient'
import ChapaStockForm from '../components/chapa/ChapaStockForm'
import ChapaStockTable from '../components/chapa/ChapaStockTable'
import RetalAltaRapida from '../components/chapa/RetalAltaRapida'
import RetalesAgrupados from '../components/chapa/RetalesAgrupados'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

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
  const [retalesOcupados, setRetalesOcupados] = useState(new Set())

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

  // Alta rápida: el servidor suma la cantidad si ya existe un retal igual
  const handleAltaRetal = async (datos) => {
    const { data, error } = await supabase.rpc('alta_retal', datos)
    if (error) {
      alert(`No se pudo guardar el retal: ${error.message}`)
      return null
    }
    // Se añade (o se actualiza si se sumó) sin recargar, para no perder el formulario
    setRetales((prev) =>
      data.sumado ? prev.map((r) => (r.id === data.retal.id ? data.retal : r)) : [data.retal, ...prev]
    )
    return data
  }

  // Sumar o restar unidades (atómico en el servidor). Se actualiza en pantalla
  // con lo que devuelve el servidor, sin recargar toda la lista.
  const marcarOcupado = (id, ocupado) =>
    setRetalesOcupados((prev) => {
      const nuevo = new Set(prev)
      if (ocupado) nuevo.add(id)
      else nuevo.delete(id)
      return nuevo
    })

  const handleAjustarRetal = async (retal, delta) => {
    marcarOcupado(retal.id, true)
    const { data, error } = await supabase.rpc('ajustar_cantidad_retal', { p_retal_id: retal.id, p_delta: delta })
    marcarOcupado(retal.id, false)
    if (error) {
      alert(error.message)
      await cargarRetales()
      return
    }
    setRetales((prev) => prev.map((r) => (r.id === data.id ? { ...r, cantidad: data.cantidad } : r)))
  }

  const handleEliminarRetal = async (retal) => {
    const confirmado = window.confirm(
      `¿Eliminar el retal ${retal.codigo} (${retal.ancho} × ${retal.largo} mm, ${retal.cantidad} uds.)? No se puede deshacer.`
    )
    if (!confirmado) return

    const { error } = await supabase.from('chapas_retales').delete().eq('id', retal.id)
    if (error) {
      alert(`No se pudo eliminar: ${error.message}`)
      return
    }
    setRetales((prev) => prev.filter((r) => r.id !== retal.id))
  }


  // Materiales y espesores conocidos (de los formatos en stock y de los retales),
  // como sugerencias del alta rápida; también se puede escribir uno nuevo
  const { materiales, espesoresPorMaterial } = useMemo(() => {
    const porMaterial = new Map()
    for (const { material, espesor } of [...formatos, ...retales]) {
      if (!porMaterial.has(material)) porMaterial.set(material, new Set())
      porMaterial.get(material).add(Number(espesor))
    }
    return {
      materiales: [...porMaterial.keys()].sort((a, b) => a.localeCompare(b)),
      espesoresPorMaterial: new Map([...porMaterial].map(([m, e]) => [m, [...e].sort((a, b) => a - b)])),
    }
  }, [formatos, retales])

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {tienePanel && (
              <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
            )}
            <h1 className="text-xl font-bold text-slate-50">Chapa</h1>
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

        <div className="max-w-6xl mx-auto px-6 flex gap-1">
          <button
            onClick={() => setPestana('stock')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              pestana === 'stock'
                ? 'border-teal-500 text-slate-50'
                : 'border-transparent text-slate-400 hover:text-slate-50'
            }`}
          >
            Stock
          </button>
          <button
            onClick={() => setPestana('retales')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              pestana === 'retales'
                ? 'border-teal-500 text-slate-50'
                : 'border-transparent text-slate-400 hover:text-slate-50'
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
            {puedeGestionarRetales && !cargandoStock && !cargandoRetales && (
              <RetalAltaRapida
                materiales={materiales}
                espesoresPorMaterial={espesoresPorMaterial}
                onAlta={handleAltaRetal}
              />
            )}

            {cargandoRetales ? (
              <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
                <Loader2 className="w-5 h-5 animate-spin" />
                Cargando retales...
              </div>
            ) : (
              <RetalesAgrupados
                retales={retales}
                ocupados={retalesOcupados}
                onAjustar={puedeGestionarRetales ? handleAjustarRetal : null}
                onEliminar={puedeGestionarRetales ? handleEliminarRetal : null}
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default Chapa