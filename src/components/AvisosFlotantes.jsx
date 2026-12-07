import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, ShoppingCart, Truck, PackageCheck, AlertTriangle } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/authContexto'

const DURACION_MS = 10000
const MAXIMO_VISIBLES = 4

const ESTILOS = {
  peticion_nueva: { icono: ShoppingCart, color: 'border-rose-500/50 text-rose-300' },
  peticion_pedida: { icono: Truck, color: 'border-sky-500/50 text-sky-300' },
  peticion_recibida: { icono: PackageCheck, color: 'border-emerald-500/50 text-emerald-300' },
  stock_minimo: { icono: AlertTriangle, color: 'border-red-500/60 text-red-300' },
}

// Tarjetas flotantes con los avisos que llegan por Supabase Realtime. La RLS
// de la tabla avisos decide quién recibe cada uno (por usuario o por rol).
const AvisosFlotantes = () => {
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const [avisos, setAvisos] = useState([])

  const usuarioId = session?.user?.id
  const rol = profile?.role

  useEffect(() => {
    if (!usuarioId || !rol) return

    supabase.realtime?.setAuth?.()
    const canal = supabase
      .channel(`avisos-${usuarioId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'avisos' }, ({ new: aviso }) => {
        setAvisos((prev) => [aviso, ...prev].slice(0, MAXIMO_VISIBLES))
        // Las páginas abiertas pueden refrescar sus datos
        window.dispatchEvent(new CustomEvent('aviso-recibido', { detail: aviso }))
        setTimeout(() => setAvisos((prev) => prev.filter((a) => a.id !== aviso.id)), DURACION_MS)
      })
      .subscribe((estado, error) => {
        if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') {
          console.warn(`Avisos en tiempo real: ${estado}`, error ?? '')
        }
      })

    return () => {
      supabase.removeChannel(canal)
    }
  }, [usuarioId, rol])

  if (avisos.length === 0) return null

  const cerrar = (id) => setAvisos((prev) => prev.filter((a) => a.id !== id))

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]" aria-live="polite">
      {avisos.map((aviso) => {
        const { icono: Icono, color } = ESTILOS[aviso.tipo] ?? ESTILOS.peticion_nueva
        return (
          <div
            key={aviso.id}
            role="status"
            className={`flex items-start gap-3 p-3 bg-slate-900/95 border-l-4 border border-slate-800 rounded-lg shadow-xl animar-entrada ${color}`}
          >
            <Icono className="w-5 h-5 shrink-0 mt-0.5" />
            <button
              onClick={() => {
                cerrar(aviso.id)
                navigate('/consumibles')
              }}
              className="flex-1 text-left text-sm text-slate-100 hover:text-slate-50"
            >
              {aviso.mensaje}
            </button>
            <button onClick={() => cerrar(aviso.id)} title="Cerrar" className="text-slate-500 hover:text-slate-50">
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

export default AvisosFlotantes
