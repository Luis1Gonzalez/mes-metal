import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, Minus, Heart, Truck, PackageCheck, X, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import { puede } from '../config/permisos'
import { supabase } from '../lib/supabaseClient'
import { fechaLegible, fechaCompleta } from '../utils/fechas'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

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

const DIAS_RECIBIDOS_VISIBLES = 30

// Recepción de un pedido: cuánto ha llegado y, si falta, si se da por servido
const RecibirPedido = ({ peticion, ocupado, onRecibir }) => {
  const pendiente = Math.max(peticion.cantidad - (peticion.cantidad_recibida ?? 0), 0)
  const [cantidad, setCantidad] = useState(pendiente)
  const [servido, setServido] = useState(false)
  const unidad = peticion.consumible?.unidad
  const parcial = Number(cantidad) < pendiente

  const enviar = (e) => {
    e.preventDefault()
    onRecibir(peticion, Number(cantidad), servido)
  }

  return (
    <form onSubmit={enviar} className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-slate-400">
        Llegan
        <input
          type="number"
          min="0"
          max={pendiente}
          required
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
          className="w-16 bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-md px-2 py-1"
        />
        {unidad}
      </label>
      {parcial && (
        <label className="flex items-center gap-1.5 text-xs text-slate-300" title="Cerrar el pedido aunque no haya llegado todo">
          <input type="checkbox" checked={servido} onChange={(e) => setServido(e.target.checked)} className="accent-emerald-500" />
          Dar por servido
        </label>
      )}
      <button
        type="submit"
        disabled={ocupado || (Number(cantidad) === 0 && !servido)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-colors"
      >
        <PackageCheck className="w-3.5 h-3.5" /> Recibir
      </button>
    </form>
  )
}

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
      {peticion.cantidad_recibida > 0 && (
        <p className="text-xs font-medium text-emerald-400">
          Han llegado {peticion.cantidad_recibida} de {peticion.cantidad} {peticion.consumible?.unidad}
        </p>
      )}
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
      // Lo recibido se sigue viendo un mes y luego desaparece de la lista
      supabase
        .from('peticiones_consumible')
        .select(SELECT_PETICIONES)
        .or(`estado.neq.recibido,recibido_at.gte.${new Date(Date.now() - DIAS_RECIBIDOS_VISIBLES * 86400000).toISOString()}`)
        .order('created_at', { ascending: false }),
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
  const recibir = (p, cantidad, servido) =>
    ejecutar(
      p.id,
      supabase.rpc('recibir_consumible', { p_peticion_id: p.id, p_cantidad: cantidad, p_dar_por_servido: servido }),
      'No se pudo registrar la recepción'
    )
  const cancelar = (p) => {
    if (!window.confirm(`¿Cancelar la petición de ${p.consumible?.nombre}?`)) return
    ejecutar(p.id, supabase.from('peticiones_consumible').delete().eq('id', p.id), 'No se pudo cancelar')
  }
  const ajustar = (c, delta) =>
    ejecutar(c.id, supabase.rpc('ajustar_stock_consumible', { p_consumible_id: c.id, p_delta: delta }), 'No se pudo cambiar el stock')
  const editar = (c, cambios) => ejecutar(c.id, supabase.from('consumibles').update(cambios).eq('id', c.id), 'No se pudo guardar')

  const aPedir = peticiones.filter((p) => p.estado === 'a_pedir')
  const pedidos = peticiones.filter((p) => p.estado === 'pedido')
  const recibidos = peticiones
    .filter((p) => p.estado === 'recibido')
    .sort((a, b) => (b.recibido_at ?? '').localeCompare(a.recibido_at ?? ''))
  const favoritos = catalogo.filter((c) => c.favorito).sort((a, b) => a.nombre.localeCompare(b.nombre))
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
            <SemanaActual />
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
                <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 mb-3">Pendientes de recibir</h2>
                {pedidos.length === 0 && <p className="text-center text-sm text-slate-500 py-10">No hay pedidos en camino.</p>}
                <ul className="space-y-2">
                  {pedidos.map((p) => (
                    <FilaPeticion key={p.id} peticion={p}>
                      {esGestor && (
                        // key con lo recibido: tras una recepción parcial, el campo propone lo que falta
                        <RecibirPedido key={`${p.id}-${p.cantidad_recibida}`} peticion={p} ocupado={ocupado === p.id} onRecibir={recibir} />
                      )}
                    </FilaPeticion>
                  ))}
                </ul>

                {recibidos.length > 0 && (
                  <>
                    <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 mt-8 mb-3">
                      Recibidos <span className="normal-case font-normal text-slate-500">· se quitan de la lista al mes</span>
                    </h2>
                    <ul className="space-y-2">
                      {recibidos.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 bg-slate-900/60 border border-slate-800 rounded-xl">
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                          <div className="flex-1 min-w-48">
                            <p className="text-sm text-slate-300">
                              {p.cantidad_recibida} {p.consumible?.unidad} · {p.consumible?.nombre}
                              {p.cantidad_recibida < p.cantidad && (
                                <span className="ml-2 text-xs text-amber-400">servido parcial ({p.cantidad_recibida} de {p.cantidad})</span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500" title={fechaCompleta(p.recibido_at)}>Recibido {fechaLegible(p.recibido_at)}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}

            {pestana === 'stock' && (
              <>
                {/* Favoritos (compartidos por todos): cantidad, unidad y mínimo de un vistazo */}
                {favoritos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
                    {favoritos.map((c) => {
                      const alerta = enMinimo(c)
                      return (
                        <div
                          key={c.id}
                          className={`p-3 rounded-xl border ${alerta ? 'bg-red-500/10 border-red-500/40' : 'bg-slate-900 border-slate-800'}`}
                        >
                          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400 truncate">
                            <Heart className="w-3.5 h-3.5 shrink-0 text-rose-400" fill="currentColor" />
                            <span className="truncate">{c.nombre}</span>
                          </p>
                          <p className={`mt-1 text-xl font-bold tabular-nums ${alerta ? 'text-red-400' : 'text-slate-50'}`}>
                            {c.stock} <span className="text-xs font-medium text-slate-400">{c.unidad}</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            Mínimo: {c.stock_minimo ?? '—'}
                            {alerta && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-semibold">En mínimo</span>}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                )}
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
                                  className={c.favorito ? 'text-rose-400' : 'text-slate-600 hover:text-slate-400'}
                                >
                                  <Heart className="w-4 h-4" fill={c.favorito ? 'currentColor' : 'none'} />
                                </button>
                              </td>
                              <td className={`px-4 py-2 ${alerta ? 'text-red-300 font-semibold' : 'text-slate-200'}`}>
                                <span className="flex items-center gap-1.5">
                                  {alerta && <AlertTriangle className="w-4 h-4 text-red-400" />}
                                  {c.nombre}
                                  {alerta && <span className="px-1.5 py-0.5 rounded text-[11px] bg-red-500/20 text-red-300">En mínimo</span>}
                                </span>
                              </td>
                              <td className="px-4 py-2">
                                {/* La unidad se fija al dar de alta el artículo y no se cambia aquí */}
                                <span className="text-slate-400">{c.unidad}</span>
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
