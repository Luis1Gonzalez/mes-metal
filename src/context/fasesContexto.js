import { createContext, useContext } from 'react'

export const FasesContext = createContext(null)

// Fases de producción leídas de la tabla fases_produccion (ordenadas).
//   fases          [{ nombre, orden, nombre_visible, color }] solo las del proceso
//   nombres        ['Punzonado', 'Plegado', ...]
//   (nombreVisible y colorFase conocen también las antiguas, como "Pendiente")
//   nombreVisible  (fase) => texto a mostrar
//   colorFase      (fase) => color hex de su etiqueta
export const useFases = () => {
  const contexto = useContext(FasesContext)
  if (!contexto) throw new Error('useFases debe usarse dentro de un FasesProvider')
  return contexto
}
