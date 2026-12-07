import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Enrutador from './components/Enrutador'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import { FasesProvider } from './context/FasesProvider.jsx'


createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Enrutador>
      <AuthProvider>
        <FasesProvider>
          <App />
        </FasesProvider>
      </AuthProvider>
    </Enrutador>
  </StrictMode>,
)
