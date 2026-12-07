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
      .select('nombre, orden, nombre_visible, color')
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
    return {
      fases,
      nombres: fases.map((f) => f.nombre),
      nombreVisible: (fase) => porNombre.get(fase)?.nombre_visible ?? fase,
      colorFase: (fase) => porNombre.get(fase)?.color ?? '#64748b',
    }
  }, [fases])

  return <FasesContext.Provider value={valor}>{children}</FasesContext.Provider>
}
