import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from './authContexto'
import { FasesContext } from './fasesContexto'

export function FasesProvider({ children }) {
  const { session } = useAuth()
  const [fases, setFases] = useState([])

  useEffect(() => {
    if (!session) return

    let cancelado = false
    supabase
      .from('fases_produccion')
      .select('nombre, orden, nombre_visible, color, en_proceso')
      .order('orden')
      .then(({ data, error }) => {
        if (!cancelado && !error) setFases(data)
      })

    return () => {
      cancelado = true
    }
  }, [session])

  const valor = useMemo(() => {
    const porNombre = new Map(fases.map((f) => [f.nombre, f]))
    // Las fases antiguas (en_proceso = false) solo sirven para nombrar y
    // colorear lotes e historial viejos; no forman parte del proceso
    const delProceso = fases.filter((f) => f.en_proceso !== false)
    return {
      fases: delProceso,
      nombres: delProceso.map((f) => f.nombre),
      nombreVisible: (fase) => porNombre.get(fase)?.nombre_visible ?? fase,
      colorFase: (fase) => porNombre.get(fase)?.color ?? '#64748b',
    }
  }, [fases])

  return <FasesContext.Provider value={valor}>{children}</FasesContext.Provider>
}
