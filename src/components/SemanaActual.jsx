import { useEffect, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { semanaISO } from '../utils/fechas'

const UNA_HORA = 3600000

// "Semana N" (ISO 8601) para la cabecera de todas las páginas. Se recalcula
// cada hora por si la página se queda abierta de domingo a lunes.
// En el móvil no se muestra.
const SemanaActual = () => {
  const [{ semana, anio }, setSemana] = useState(() => semanaISO())

  useEffect(() => {
    const intervalo = setInterval(() => setSemana(semanaISO()), UNA_HORA)
    return () => clearInterval(intervalo)
  }, [])

  return (
    <span
      title={`Semana ISO ${semana} de ${anio}`}
      className="hidden sm:flex shrink-0 items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-300 bg-slate-800 rounded-full"
    >
      <CalendarDays className="w-3.5 h-3.5" />
      Semana {semana}
    </span>
  )
}

export default SemanaActual
