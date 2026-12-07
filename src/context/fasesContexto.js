import { createContext, useContext } from 'react'

export const FasesContext = createContext(null)

// Fases de producción leídas de la tabla fases_produccion (ordenadas).
//   fases          [{ nombre, orden, nombre_visible }]
//   nombres        ['Pendiente', 'Devanado', ...]
//   nombreVisible  (fase) => texto a mostrar
export const useFases = () => {
  const contexto = useContext(FasesContext)
  if (!contexto) throw new Error('useFases debe usarse dentro de un FasesProvider')
  return contexto
}
