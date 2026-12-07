import { Routes, Route, Navigate } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Incidencias from './pages/Incidencias'
import Herramientas from './pages/Herramientas'
import Lotes from './pages/Lotes'
import PiezasEstandar from './pages/PiezasEstandar'
import Chapa from './pages/Chapa'
import Usuarios from './pages/Usuarios'
import Consumibles from './pages/Consumibles'
import Paneladora from './pages/Paneladora'
import Login from './pages/Login'
import ProtectedRoute from './components/ProtectedRoute'
import { SECCIONES } from './config/secciones'

// Página de cada sección (la ruta y el permiso vienen de config/secciones.js)
const PAGINAS = {
  lotes: Lotes,
  incidencias: Incidencias,
  herramientas: Herramientas,
  piezas: PiezasEstandar,
  chapa: Chapa,
  consumibles: Consumibles,
  paneladora: Paneladora,
  usuarios: Usuarios,
}

const Core = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      {SECCIONES.map(({ clave, ruta, permiso }) => {
        const Pagina = PAGINAS[clave]
        return (
          <Route
            key={clave}
            path={ruta}
            element={<ProtectedRoute permiso={permiso}><Pagina /></ProtectedRoute>}
          />
        )
      })}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default Core
