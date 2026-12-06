// Evaluación de filtros con la misma sintaxis que usa PostgREST/Supabase:
// .eq('col', v), .or('col.eq.v,and(col.gt.v,col.is.null)'), etc.

const normalizar = (valor) => {
  if (valor === 'true') return true
  if (valor === 'false') return false
  if (valor === 'null') return null
  return valor
}

const comparar = (a, b) => {
  if (a == null || b == null) return null
  const na = Number(a)
  const nb = Number(b)
  if (a !== '' && b !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) {
    return na - nb
  }
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0
}

const iguales = (a, b) => {
  if (a == null || b == null) return a == b
  if (typeof a === 'boolean' || typeof b === 'boolean') return String(a) === String(b)
  return comparar(a, b) === 0
}

export const cumple = (fila, columna, operador, valor) => {
  const actual = fila[columna]
  const esperado = typeof valor === 'string' ? normalizar(valor) : valor

  switch (operador) {
    case 'eq':
      return iguales(actual, esperado)
    case 'neq':
      return actual != null && !iguales(actual, esperado)
    case 'is':
      return esperado === null ? actual == null : iguales(actual, esperado)
    case 'gt':
      return comparar(actual, esperado) > 0
    case 'gte':
      return comparar(actual, esperado) >= 0
    case 'lt':
      return comparar(actual, esperado) < 0
    case 'lte':
      return comparar(actual, esperado) <= 0
    case 'like':
    case 'ilike': {
      if (actual == null) return false
      // % = cualquier texto, _ = un carácter; el resto se compara literalmente
      const patron = String(valor)
        .split('')
        .map((c) => (c === '%' ? '.*' : c === '_' ? '.' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        .join('')
      return new RegExp(`^${patron}$`, operador === 'ilike' ? 'i' : '').test(String(actual))
    }
    case 'in': {
      const lista = Array.isArray(valor)
        ? valor
        : String(valor).replace(/^\(|\)$/g, '').split(',')
      return lista.some((v) => iguales(actual, typeof v === 'string' ? normalizar(v) : v))
    }
    default:
      throw new Error(`Operador no soportado en modo local: ${operador}`)
  }
}

// Separa por comas que no estén dentro de paréntesis
export const separarNivelSuperior = (texto) => {
  const partes = []
  let nivel = 0
  let actual = ''
  for (const c of texto) {
    if (c === '(') nivel++
    if (c === ')') nivel--
    if (c === ',' && nivel === 0) {
      partes.push(actual.trim())
      actual = ''
    } else {
      actual += c
    }
  }
  if (actual.trim()) partes.push(actual.trim())
  return partes
}

// Convierte 'a.eq.1,and(b.gt.2,c.is.null)' en una función (fila) => boolean
export const compilarLogico = (texto, tipo = 'or') => {
  const condiciones = separarNivelSuperior(texto).map((parte) => {
    const grupo = parte.match(/^(and|or)\((.*)\)$/)
    if (grupo) return compilarLogico(grupo[2], grupo[1])

    const primerPunto = parte.indexOf('.')
    const segundoPunto = parte.indexOf('.', primerPunto + 1)
    const columna = parte.slice(0, primerPunto)
    let operador = parte.slice(primerPunto + 1, segundoPunto)
    const valor = parte.slice(segundoPunto + 1)

    if (operador === 'not') {
      const resto = valor
      const punto = resto.indexOf('.')
      operador = resto.slice(0, punto)
      const v = resto.slice(punto + 1)
      return (fila) => !cumple(fila, columna, operador, v)
    }

    return (fila) => cumple(fila, columna, operador, valor)
  })

  return tipo === 'and'
    ? (fila) => condiciones.every((c) => c(fila))
    : (fila) => condiciones.some((c) => c(fila))
}

export const compararParaOrden = comparar
