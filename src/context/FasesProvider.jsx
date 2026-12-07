import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from './AuthContext'
import { FasesContext } from './fasesContexto'

export function FasesProvider({ children }) {
  const { session } = useAuth()
  const [fases, setFases] = useState([])

  useEffect(() => {
    if (!session) return

    let cancelado = false
    supabase
      .from('fases_produccion')
      .select('nombre, orden, nombre_visible')
      .order('orden')
      .then(({ data, error }) => {
        if (!cancelado && !error) setFases(data)
      })

    return () => {
      cancelado = true
    }
  }, [session])

  const valor = useMemo(() => {
    const visibles = new Map(fases.map((f) => [f.nombre, f.nombre_visible ?? f.nombre]))
    return {
      fases,
      nombres: fases.map((f) => f.nombre),
      nombreVisible: (fase) => visibles.get(fase) ?? fase,
    }
  }, [fases])

  return <FasesContext.Provider value={valor}>{children}</FasesContext.Provider>
}
