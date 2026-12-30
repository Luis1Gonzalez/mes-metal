import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Construction } from 'lucide-react'
import { useAuth } from '../context/authContexto'
import BotonTema from '../components/BotonTema'
import SemanaActual from '../components/SemanaActual'

const PESTANAS = [
  { clave: 'programas', titulo: 'Programas', texto: 'Aquí se gestionarán los programas de la paneladora.' },
  { clave: 'incidencias', titulo: 'Incidencias', texto: 'Aquí se registrarán las incidencias de la paneladora.' },
]

// Sección preparada para la paneladora; de momento, en construcción
const Paneladora = () => {
  const { profile } = useAuth()
  const [pestana, setPestana] = useState(PESTANAS[0].clave)
  const actual = PESTANAS.find((p) => p.clave === pestana)

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-slate-400 hover:text-slate-50 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-slate-50">Paneladora</h1>
            <SemanaActual />
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-400">{profile?.nombre}</span>
            <BotonTema />
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-6 flex gap-1">
          {PESTANAS.map((p) => (
            <button
              key={p.clave}
              onClick={() => setPestana(p.clave)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                pestana === p.clave ? 'border-indigo-500 text-slate-50' : 'border-transparent text-slate-400 hover:text-slate-50'
              }`}
            >
              {p.titulo}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-16">
        <div className="max-w-md mx-auto text-center bg-slate-900 border border-dashed border-slate-700 rounded-2xl p-10 animar-entrada" key={pestana}>
          <Construction className="w-10 h-10 text-amber-400 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-slate-50 mb-1">{actual.titulo}: en construcción</h2>
          <p className="text-sm text-slate-400">{actual.texto}</p>
        </div>
      </main>
    </div>
  )
}

export default Paneladora
