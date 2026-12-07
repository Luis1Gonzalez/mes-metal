// Orden fijo de las fases de producción física, después de que
// el lote termina su programación.
//
// "Pendiente" es un estado de espera: el lote ya fue lanzado a
// producción (botón "Lanzar a producción"), pero el jefe de turno todavía no lo
// ha arrancado físicamente en el proceso de Devanado.
//
// El jefe de turno avanza el lote de una fase a la siguiente,
// en este orden exacto, con el botón dinámico "Finalizar [fase]".
export const FASES_PRODUCCION = [
  'Pendiente',
  'Devanado',
  'Punzonado',
  'Plegado',
  'Pegamento',
  'Soldadura',
  'Pintura',
  'Montaje',
  'Almacén',
  'Despacho',
]

// Algunos nombres de fase, tal como se guardan en la base de datos,
// no son lo suficientemente claros para mostrárselos al usuario tal
// cual (ej: "Pendiente" es ambiguo, se confunde con el estado del lote).
// Esta función traduce el nombre interno a un nombre visible, sin
// tocar el valor real que se guarda y compara en el código.
const NOMBRES_VISIBLES = {
  Pendiente: 'Lanzado a producción',
}

export const obtenerNombreFaseVisible = (fase) => NOMBRES_VISIBLES[fase] ?? fase