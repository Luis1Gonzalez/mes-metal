import Core from './Core'
import AvisoDemo from './components/AvisoDemo'
import AvisosFlotantes from './components/AvisosFlotantes'
import EstadoConexion from './components/EstadoConexion'
import SesionCaducada from './components/SesionCaducada'

function App() {
  return (
    <>
      <Core />
      <AvisoDemo />
      <AvisosFlotantes />
      <EstadoConexion />
      <SesionCaducada />
    </>
  )
}

export default App
