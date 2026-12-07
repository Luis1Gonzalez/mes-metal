import { useEffect, useRef, useState } from 'react'

// Botón que solo actúa si se mantiene pulsado `duracion` ms (ratón, dedo o
// teclado). Muestra una barra de progreso; si se suelta antes, se cancela.
const BotonMantenerPulsado = ({
  onCompletado,
  duracion = 1500,
  disabled = false,
  className = '',
  colorBarra = 'bg-amber-400',
  title,
  children,
}) => {
  const [progreso, setProgreso] = useState(0)
  const inicio = useRef(null)
  const frame = useRef(null)

  const cancelar = () => {
    cancelAnimationFrame(frame.current)
    inicio.current = null
    setProgreso(0)
  }

  const avanzar = (ahora) => {
    if (inicio.current == null) return
    const p = Math.min((ahora - inicio.current) / duracion, 1)
    setProgreso(p)
    if (p >= 1) {
      cancelar()
      onCompletado()
    } else {
      frame.current = requestAnimationFrame(avanzar)
    }
  }

  const empezar = (e) => {
    if (disabled || inicio.current != null) return
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return
    if (e.type === 'keydown') e.preventDefault()
    inicio.current = performance.now()
    frame.current = requestAnimationFrame(avanzar)
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onPointerDown={empezar}
      onPointerUp={cancelar}
      onPointerLeave={cancelar}
      onPointerCancel={cancelar}
      onKeyDown={empezar}
      onKeyUp={cancelar}
      onBlur={cancelar}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden select-none touch-none ${className}`}
    >
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 opacity-30 ${colorBarra}`}
        style={{ width: `${progreso * 100}%` }}
      />
      <span className="relative flex items-center gap-1.5">{children}</span>
    </button>
  )
}

export default BotonMantenerPulsado
