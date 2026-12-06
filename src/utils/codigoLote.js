// Formato de código de lote: LOTE + espacio + fecha DDMMAA + "-" + número de lote del día
// Ejemplo: LOTE 071226-1 es el primer lote creado el 7 de diciembre de 2026.

const dosDigitos = (n) => String(n).padStart(2, '0')

export const prefijoCodigoLote = (fecha = new Date()) =>
  `LOTE ${dosDigitos(fecha.getDate())}${dosDigitos(fecha.getMonth() + 1)}${dosDigitos(fecha.getFullYear() % 100)}-`

// Devuelve el siguiente código libre del día, a partir de los códigos que ya existen
export const siguienteCodigoLote = (codigosExistentes, fecha = new Date()) => {
  const prefijo = prefijoCodigoLote(fecha)
  const maximo = codigosExistentes
    .filter((c) => c?.startsWith(prefijo))
    .map((c) => Number(c.slice(prefijo.length)))
    .filter((n) => Number.isInteger(n))
    .reduce((max, n) => Math.max(max, n), 0)

  return `${prefijo}${maximo + 1}`
}
