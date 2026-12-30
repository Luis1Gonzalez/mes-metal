import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, Minus, Star, Truck, PackageCheck, X, AlertTriangle } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import { supabase } from '../lib/supabaseClient'
import { fechaLegible, fechaCompleta } from '../utils/fechas'
import BotonTema from '../components/BotonTema'

const UNIDADES = ['unidades', 'cajas', 'rollos']

const SELECT_PETICIONES = `
  *,
  consumible:consumibles!consumible_id(nombre, unidad),
  solicitante:profiles!solicitado_por(nombre),
  pedidor:profiles!pedido_por(nombre)
`

const campo =
  'bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-rose-600'

const enMinimo = (c) => c.favorito && c.stock_minimo != null && c.stock <= c.stock_minimo

// Formulario para pedir: si el nombre no está en el catálogo, se da de alta
const FormularioPedir = ({ catalogo, onPedir }) => {
  const [nombre, setNombre] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [unidad, setUnidad] = useState('unidades')
  const [enviando, setEnviando] = useState(false)

  const existente = catalogo.find((c) => c.nombre.trim().toLowerCase() === nombre.trim().toLowerCase())

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const hecho = await onPedir({ p_nombre: nombre, p_cantidad: Number(cantidad), p_unidad: existente?.unidad ?? unidad })
    setEnviando(false)
    if (hecho) {
      setNombre('')
      setCantidad(1)
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-wrap items-end gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4 mb-6">
      <div className="flex-1 min-w-48">
        <label htmlFor="cons-nombre" className="block text-xs font-medium text-slate-400 mb-1">¿Qué hace falta?</label>
        <input
          id="cons-nombre"
          required
          list="cons-catalogo"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Folios A4, cinta de embalar..."
          className={`w-full ${campo}`}
        />
        <datalist id="cons-catalogo">
          {catalogo.map((c) => <option key={c.id} value={c.nombre} />)}
        </datalist>
      </div>
      <div className="w-24">
        <label htmlFor="cons-cantidad" className="block text-xs font-medium text-slate-400 mb-1">Cantidad</label>
        <input id="cons-cantidad" required type="number" min="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={`w-full ${campo}`} />
      </div>
      <div className="w-32">
        <label htmlFor="cons-unidad" className="block text-xs font-medium text-slate-400 mb-1">Unidad</label>
        <select
          id="cons-unidad"
          value={existente?.unidad ?? unidad}
          disabled={Boolean(existente)}
          onChange={(e) => setUnidad(e.target.value)}
          className={`w-full ${campo} disabled:opacity-60`}
        >
          {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>
      <button
        type="submit"
        disabled={enviando}
        className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 rounded-lg transition-colors"
      >
        <Plus className="w-4 h-4" /> Pedir
      </button>
      {nombre.trim() && !existente && (
        <p className="w-full -mt-1 text-xs text-slate-500">«{nombre.trim()}» no está en el catálogo: se dará de alta al pedirlo.</p>
      )}
    </form>
  )
}

const FilaPeticion = ({ peticion, children }) => (
  <li className="flex flex-wrap items-center gap-3 px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl animar-entrada">
    <div className="flex-1 min-w-48">
      <p className="text-sm font-semibold text-slate-50">
        {peticion.cantidad} {peticion.consumible?.unidad} · {peticion.consumible?.nombre}
      </p>
      <p className="text-xs text-slate-500" title={fechaCompleta(peticion.pedido_at ?? peticion.created_at)}>
        Lo pidió {peticion.solicitante?.nombre ?? 'alguien'} {fechaLegible(peticion.created_at)}
        {peticion.pedido_at && ` · pedido por ${peticion.pedidor?.nombre ?? '—'} ${fechaLegible(peticion.pedido_at)}`}
      </p>
    </div>
    {children}
  </li>
)

const Consumibles = () => {
  const { user, profile } = useAuth()
  const rol = profile?.role
  const esGestor = puede(rol, 'consumible:gestionar')

  const [pestana, setPestana] = useState('a_pedir')
  const [catalogo, setCatalogo] = useState([])
  const [peticiones, setPeticiones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(null)

  const cargar = useCallback(async () => {
    const [cat, pet] = await Promise.all([
      supabase.from('consumibles').select('*').order('nombre'),
      supabase.from('peticiones_consumible').select(SELECT_PETICIONES).neq('estado', 'recibido').order('created_at', { ascending: false }),
    ])
    if (!cat.error) setCatalogo(cat.data)
    if (!pet.error) setPeticiones(pet.data)
    setCargando(false)
  }, [])

  useEffect(() => {
    const cargarInicial = async () => {
      await cargar()
    }
    cargarInicial()

    // Si llega un aviso (otro usuario pidió, tramitó o recibió algo), se refresca
    const alAviso = () => cargar()
    window.addEventListener('aviso-recibido', alAviso)
    return () => window.removeEventListener('aviso-recibido', alAviso)
  }, [cargar])

  const ejecutar = async (clave, accion, mensajeError) => {
    setOcupado(clave)
    const { error } = await accion
    setOcupado(null)
    if (error) {
      alert(`${mensajeError}: ${error.message}`)
      return false
    }
    await cargar()
    return true
  }

  const pedir = (datos) => ejecutar('pedir', supabase.rpc('solicitar_consumible', datos), 'No se pudo pedir')
  const marcarPedido = (p) => ejecutar(p.id, supabase.rpc('marcar_consumible_pedido', { p_peticion_id: p.id }), 'No se pudo marcar')
  const marcarRecibido = (p) => ejecutar(p.id, supabase.rpc('marcar_consumible_recibido', { p_peticion_id: p.id }), 'No se pudo marcar')
  const cancelar = (p) => {
    if (!window.confirm(`¿Cancelar la petición de ${p.consumible?.nombre}?`)) return
    ejecutar(p.id, supabase.from('peticiones_consumible').delete().eq('id', p.id), 'No se pudo cancelar')
  }
  const ajustar = (c, delta) =>
    ejecutar(c.id, supabase.rpc('ajustar_stock_consumible', { p_consumible_id: c.id, p_delta: delta }), 'No se pudo cambiar el stock')
  const editar = (c, cambios) => ejecutar(c.id, supabase.from('consumibles').update(cambios).eq('id', c.id), 'No se pudo guardar')

  const aPedir = peticiones.filter((p) => p.estado === 'a_pedir')
  const pedidos = peticiones.filter((p) => p.estado === 'pedido')
  const enAlerta = catalogo.filter(enMinimo)

  const pestanas = [
    { clave: 'a_pedir', titulo: 'A pedir', n: aPedir.length },
    { clave: 'pedidos', titulo: 'Pedidos', n: pedidos.length },
    { clave: 'stock', titulo: 'Stock', n: enAlerta.length, alerta: enAlerta.length > 0 },
  ]

  const botonAccion = 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50'

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-slate-50">Consumibles</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-400">{profile?.nombre}</span>
            <BotonTema />
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-6 flex gap-1">
          {pestanas.map((p) => (
            <button
              key={p.clave}
              onClick={() => setPestana(p.clave)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                pestana === p.clave ? 'border-rose-500 text-slate-50' : 'border-transparent text-slate-400 hover:text-slate-50'
              }`}
            >
              {p.titulo}
              {p.n > 0 && (
                <span className={`text-[11px] px-1.5 rounded-full ${p.alerta ? 'bg-red-500/20 text-red-300' : 'bg-slate-800 text-slate-300'}`}>
                  {p.n}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {cargando ? (
          <div className="flex items-center justify-center gap-2 text-slate-400 py-16">
            <Loader2 className="w-5 h-5 animate-spin" /> Cargando...
          </div>
        ) : (
          <>
            {pestana === 'a_pedir' && (
              <>
                {puede(rol, 'consumible:solicitar') && <FormularioPedir catalogo={catalogo} onPedir={pedir} />}
                {aPedir.length === 0 && <p className="text-center text-sm text-slate-500 py-10">No hay nada pendiente de pedir.</p>}
                <ul className="space-y-2">
                  {aPedir.map((p) => (
                    <FilaPeticion key={p.id} peticion={p}>
                      {(p.solicitado_por === user?.id || esGestor) && (
                        <button onClick={() => cancelar(p)} disabled={ocupado === p.id} title="Cancelar petición" className="p-2 text-slate-500 hover:text-red-400">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      {esGestor && (
                        <button onClick={() => marcarPedido(p)} disabled={ocupado === p.id} className={`${botonAccion} text-white bg-sky-600 hover:bg-sky-500`}>
                          <Truck className="w-3.5 h-3.5" /> Marcar pedido
                        </button>
                      )}
                    </FilaPeticion>
                  ))}
                </ul>
              </>
            )}

            {pestana === 'pedidos' && (
              <>
                {pedidos.length === 0 && <p className="text-center text-sm text-slate-500 py-10">No hay pedidos en camino.</p>}
                <ul className="space-y-2">
                  {pedidos.map((p) => (
                    <FilaPeticion key={p.id} peticion={p}>
                      {esGestor && (
                        <button onClick={() => marcarRecibido(p)} disabled={ocupado === p.id} className={`${botonAccion} text-white bg-emerald-600 hover:bg-emerald-500`}>
                          <PackageCheck className="w-3.5 h-3.5" /> Recibido (suma al stock)
                        </button>
                      )}
                    </FilaPeticion>
                  ))}
                </ul>
              </>
            )}

            {pestana === 'stock' && (
              <>
                {catalogo.length === 0 && <p className="text-center text-sm text-slate-500 py-10">El catálogo está vacío: pide algo y se dará de alta.</p>}
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-800">
                        <th className="px-4 py-3 w-10"></th>
                        <th className="px-4 py-3 font-medium">Consumible</th>
                        <th className="px-4 py-3 font-medium">Unidad</th>
                        <th className="px-4 py-3 font-medium">Mínimo</th>
                        <th className="px-4 py-3 font-medium text-right">Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...catalogo]
                        .sort((a, b) => b.favorito - a.favorito || a.nombre.localeCompare(b.nombre))
                        .map((c) => {
                          const alerta = enMinimo(c)
                          return (
                            <tr key={c.id} className="border-b border-slate-800/60 last:border-0">
                              <td className="px-4 py-2">
                                <button
                                  onClick={() => esGestor && editar(c, { favorito: !c.favorito, stock_minimo: c.favorito ? null : c.stock_minimo })}
                                  disabled={!esGestor || ocupado === c.id}
                                  title={esGestor ? (c.favorito ? 'Quitar de favoritos' : 'Marcar como favorito') : c.favorito ? 'Favorito' : undefined}
                                  className={c.favorito ? 'text-amber-400' : 'text-slate-700 hover:text-slate-500'}
                                >
                                  <Star className="w-4 h-4" fill={c.favorito ? 'currentColor' : 'none'} />
                                </button>
                              </td>
                              <td className={`px-4 py-2 ${alerta ? 'text-red-300 font-semibold' : 'text-slate-200'}`}>
                                <span className="flex items-center gap-1.5">
                                  {alerta && <AlertTriangle className="w-4 h-4 text-red-400" />}
                                  {c.nombre}
                                </span>
                              </td>
                              <td className="px-4 py-2">
                                {esGestor ? (
                                  <select
                                    value={c.unidad}
                                    disabled={ocupado === c.id}
                                    onChange={(e) => editar(c, { unidad: e.target.value })}
                                    className="bg-slate-950 border border-slate-800 text-xs text-slate-200 rounded-md px-2 py-1"
                                  >
                                    {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
                                  </select>
                                ) : (
                                  <span className="text-slate-400">{c.unidad}</span>
                                )}
                              </td>
                              <td className="px-4 py-2">
                                {!c.favorito ? (
                                  <span className="text-xs text-slate-600" title="Solo los favoritos tienen stock mínimo">—</span>
                                ) : esGestor ? (
                                  <input
                                    type="number"
                                    min="0"
                                    defaultValue={c.stock_minimo ?? ''}
                                    placeholder="—"
                                    onBlur={(e) => {
                                      const v = e.target.value === '' ? null : Number(e.target.value)
                                      if (v !== c.stock_minimo) editar(c, { stock_minimo: v })
                                    }}
                                    className="w-16 bg-slate-950 border border-slate-800 text-xs text-slate-200 rounded-md px-2 py-1"
                                  />
                                ) : (
                                  <span className="text-slate-400">{c.stock_minimo ?? '—'}</span>
                                )}
                              </td>
                              <td className="px-4 py-2">
                                <div className="flex items-center justify-end gap-2">
                                  {puede(rol, 'consumible:usar') && (
                                    <button
                                      onClick={() => ajustar(c, -1)}
                                      disabled={c.stock === 0 || ocupado === c.id}
                                      title="Gastar una"
                                      className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <span className={`w-10 text-center font-bold tabular-nums ${alerta ? 'text-red-400' : 'text-slate-50'}`}>{c.stock}</span>
                                  {puede(rol, 'consumible:usar') && (
                                    <button
                                      onClick={() => ajustar(c, 1)}
                                      disabled={ocupado === c.id}
                                      title="Corregir: sumar una"
                                      className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default Consumibles
