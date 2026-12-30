// Animación al pedirse un lote: la tarjeta aparece grande en el centro de la
// pantalla y luego se encoge hasta su sitio entre las demás, para que se vea
// dónde ha quedado. Solo usa transform y opacity (Web Animations API).
//
// Devuelve una promesa que se resuelve al terminar (o al momento si el
// usuario pidió reducir el movimiento: entonces solo se lleva a la vista).

const DURACION_MS = 1700
const ESCALA_CENTRO = 1.35

export const animarLotePedido = (nodo) => {
  if (!nodo) return Promise.resolve()

  const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reducirMovimiento || !nodo.animate) {
    nodo.scrollIntoView({ block: 'center' })
    return Promise.resolve()
  }

  // Primero se coloca su sitio final en la vista (un solo salto, sin animar),
  // y desde ahí se calcula cuánto hay que moverla para que empiece centrada
  nodo.scrollIntoView({ block: 'center' })
  const caja = nodo.getBoundingClientRect()
  const dx = window.innerWidth / 2 - (caja.left + caja.width / 2)
  const dy = window.innerHeight / 2 - (caja.top + caja.height / 2)
  // Que quepa en pantallas pequeñas
  const escala = Math.min(ESCALA_CENTRO, (window.innerWidth * 0.9) / caja.width, (window.innerHeight * 0.85) / caja.height)

  // Fondo oscurecido mientras dura
  const fondo = document.createElement('div')
  fondo.setAttribute('aria-hidden', 'true')
  Object.assign(fondo.style, { position: 'fixed', inset: '0', background: 'rgb(2 6 23 / 0.6)', zIndex: '40', pointerEvents: 'none' })
  document.body.appendChild(fondo)

  const estiloPrevio = { position: nodo.style.position, zIndex: nodo.style.zIndex }
  nodo.style.position = 'relative'
  nodo.style.zIndex = '50'

  const centro = `translate(${dx}px, ${dy}px) scale(${escala})`
  const animTarjeta = nodo.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${escala * 0.6})`, opacity: 0, offset: 0, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' },
      { transform: centro, opacity: 1, offset: 0.18, easing: 'linear' },
      { transform: centro, opacity: 1, offset: 0.55, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 1 },
    ],
    { duration: DURACION_MS }
  )
  fondo.animate(
    [
      { opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.15 },
      { opacity: 1, offset: 0.55 },
      { opacity: 0, offset: 1 },
    ],
    { duration: DURACION_MS, fill: 'forwards' }
  )

  const limpiar = () => {
    fondo.remove()
    nodo.style.position = estiloPrevio.position
    nodo.style.zIndex = estiloPrevio.zIndex
  }
  return animTarjeta.finished.then(limpiar, limpiar)
}
