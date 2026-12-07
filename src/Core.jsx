import { Routes, Route } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Incidencias from './pages/Incidencias'
import Herramientas from './pages/Herramientas'
import Lotes from './pages/Lotes'
import PiezasEstandar from './pages/PiezasEstandar'
import Chapa from './pages/Chapa'
import Login from './pages/Login'
import ProtectedRoute from './components/ProtectedRoute'

const Core = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/incidencias" element={<ProtectedRoute><Incidencias /></ProtectedRoute>} />
      <Route path="/herramientas" element={<ProtectedRoute><Herramientas /></ProtectedRoute>} />
      <Route path="/lotes" element={<ProtectedRoute><Lotes /></ProtectedRoute>} />
      <Route path="/piezas-estandar" element={<ProtectedRoute><PiezasEstandar /></ProtectedRoute>} />
      <Route path="/chapa" element={<ProtectedRoute><Chapa /></ProtectedRoute>} />
    </Routes>
  )
}

export default Core