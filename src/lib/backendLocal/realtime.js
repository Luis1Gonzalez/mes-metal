// "Realtime" del modo local: avisa a los canales suscritos de esta pestaña
// cuando se inserta una fila, si el usuario actual tiene permiso para verla
// (la misma regla que aplica la RLS en Supabase Realtime).
import { filaVisible } from './consulta'
import { leerSesion } from './sesion'

const suscripciones = new Set() // { tabla, evento, callback, usuarioId }

export const emitir = (tabla, evento, fila) => {
  for (const s of suscripciones) {
    if (s.tabla === tabla && (s.evento === '*' || s.evento === evento) && filaVisible(tabla, fila, s.usuarioId)) {
      // Asíncrono, como un mensaje que llega por la red
      setTimeout(() => s.callback({ eventType: evento, new: fila, old: {} }), 0)
    }
  }
}

export const crearCanal = () => {
  const propias = []
  const canal = {
    on(_tipo, { event, table }, callback) {
      propias.push({ tabla: table, evento: event, callback })
      return canal
    },
    subscribe(callback) {
      const usuarioId = leerSesion()?.user?.id ?? null
      propias.forEach((s) => suscripciones.add(Object.assign(s, { usuarioId })))
      callback?.('SUBSCRIBED')
      return canal
    },
    unsubscribe() {
      propias.forEach((s) => suscripciones.delete(s))
    },
  }
  return canal
}
