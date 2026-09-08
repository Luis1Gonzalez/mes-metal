import { createContext, useContext, useState } from 'react'

const NavigationContext = createContext(null)

export function NavigationProvider({ children }) {
  // Guarda info de la sección activa, útil para resaltar el botón
  // activo en el dashboard o mostrar el título de la página actual.
  const [seccionActiva, setSeccionActiva] = useState('dashboard')

  const value = {
    seccionActiva,
    setSeccionActiva,
  }

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  )
}

export function useNavigation() {
  const context = useContext(NavigationContext)
  if (!context) {
    throw new Error('useNavigation debe usarse dentro de un NavigationProvider')
  }
  return context
}