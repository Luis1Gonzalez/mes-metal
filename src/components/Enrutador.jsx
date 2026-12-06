import { BrowserRouter, HashRouter } from 'react-router-dom'
import { ROUTER_HASH } from '../lib/modo'

// En GitHub Pages se usan rutas con # (/#/lotes) para que recargar la página no dé 404
const Enrutador = ({ children }) =>
  ROUTER_HASH ? <HashRouter>{children}</HashRouter> : <BrowserRouter>{children}</BrowserRouter>

export default Enrutador
