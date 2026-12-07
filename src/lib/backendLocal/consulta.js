// Constructor de consultas compatible con la parte de supabase-js que usa la app:
// from(t).select(cols).eq().neq().in().is().gt().gte().lt().lte().like().ilike().or().order().limit().single()
// from(t).insert(obj | obj[]), .update(obj).eq(...), .delete().eq(...)
import { tabla, reemplazarTabla, guardar, RELACIONES, CASCADAS, PONER_A_NULL, valoresPorDefecto } from './baseDatos'
import { cumple, compilarLogico, separarNivelSuperior, compararParaOrden } from './filtros'
import { refsAUrls, urlsARefs } from './archivos'
import { leerSesion } from './sesion'
import { puede } from '../../config/permisos'

const RETARDO_MS = 120 // simula la latencia de red para que se vean los "Cargando..."
const esperar = () => new Promise((r) => setTimeout(r, RETARDO_MS))

const copiar = (v) => JSON.parse(JSON.stringify(v))

// Escrituras que en Supabase la RLS no permite (se hacen con funciones RPC)
// Lecturas restringidas por la RLS (tabla -> acción de permisos necesaria),
// igual que las políticas "ver" de supabase/migrations
const LECTURA_RESTRINGIDA = {
  lotes: 'seccion:lotes',
  lote_fases_historial: 'seccion:lotes',
  lote_involucrados: 'seccion:lotes',
  fases_produccion: 'seccion:lotes',
  lote_notas: 'lote:notas',
  incidencias: 'seccion:incidencias',
  piezas_estandar: 'seccion:piezas',
  herramientas: 'seccion:herramientas',
  torreta_posiciones: 'seccion:herramientas',
  chapas_stock: 'seccion:chapa',
  chapas_retales: 'seccion:chapa',
}

const puedeLeer = (nombreTabla) => {
  const accion = LECTURA_RESTRINGIDA[nombreTabla]
  if (!accion) return true
  const sesion = leerSesion()
  const rol = tabla('profiles').find((p) => p.id === sesion?.user?.id)?.role
  return puede(rol, accion)
}

const SOLO_POR_RPC = {
  lotes: ['insert', 'update'],
  lote_fases_historial: ['insert', 'update', 'delete'],
  lote_involucrados: ['insert', 'update', 'delete'],
  lote_notas: ['insert', 'update', 'delete'],
  profiles: ['insert', 'update', 'delete'],
  chapas_retales: ['insert', 'update'],
  torreta_posiciones: ['insert', 'update', 'delete'],
}

// Proyecta las columnas pedidas, resolviendo embeds como
//   alias:profiles!creado_por(nombre)   o   lotes(codigo)
const proyectar = (nombreTabla, fila, columnas) => {
  const partes = separarNivelSuperior(columnas || '*')
  const resultado = {}

  for (const parte of partes) {
    const embed = parte.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/)

    if (!embed) {
      if (parte === '*') Object.assign(resultado, fila)
      else resultado[parte] = fila[parte]
      continue
    }

    const [, alias, tablaRel, pista, subColumnas] = embed
    const clave = alias ?? tablaRel
    const fk = pista ?? RELACIONES[nombreTabla]?.[tablaRel]

    if (fk) {
      // muchos a uno: esta fila apunta a la relacionada (devuelve objeto o null)
      const relacionada = tabla(tablaRel).find((r) => r.id === fila[fk])
      resultado[clave] = relacionada ? proyectar(tablaRel, relacionada, subColumnas) : null
      continue
    }

    const fkInversa = RELACIONES[tablaRel]?.[nombreTabla]
    if (!fkInversa) throw new Error(`Relación desconocida en modo local: ${nombreTabla} -> ${tablaRel}`)

    // uno a muchos: filas de la otra tabla que apuntan a esta (devuelve array)
    resultado[clave] = (puedeLeer(tablaRel) ? tabla(tablaRel) : [])
      .filter((r) => r[fkInversa] === fila.id)
      .map((r) => proyectar(tablaRel, r, subColumnas))
  }

  return resultado
}

const prepararEscritura = (fila) => {
  const salida = {}
  for (const [k, v] of Object.entries(fila)) salida[k] = urlsARefs(v)
  return salida
}

const prepararLectura = (fila) => {
  const salida = {}
  for (const [k, v] of Object.entries(fila)) {
    salida[k] = v && typeof v === 'object' && !Array.isArray(v) ? prepararLectura(v) : refsAUrls(v)
  }
  return salida
}

class Consulta {
  constructor(nombreTabla) {
    this.nombreTabla = nombreTabla
    this.operacion = 'select'
    this.columnas = '*'
    this.devolverFilas = false
    this.filtros = []
    this.ordenes = []
    this.limite = null
    this.unica = false
    this.payload = null
  }

  select(columnas = '*') {
    this.columnas = columnas
    if (this.operacion !== 'select') this.devolverFilas = true
    return this
  }

  insert(datos) {
    this.operacion = 'insert'
    this.payload = datos
    return this
  }

  update(datos) {
    this.operacion = 'update'
    this.payload = datos
    return this
  }

  delete() {
    this.operacion = 'delete'
    return this
  }

  filtro(columna, operador, valor) {
    this.filtros.push((fila) => cumple(fila, columna, operador, valor))
    return this
  }

  eq(c, v) { return this.filtro(c, 'eq', v) }
  neq(c, v) { return this.filtro(c, 'neq', v) }
  gt(c, v) { return this.filtro(c, 'gt', v) }
  gte(c, v) { return this.filtro(c, 'gte', v) }
  lt(c, v) { return this.filtro(c, 'lt', v) }
  lte(c, v) { return this.filtro(c, 'lte', v) }
  is(c, v) { return this.filtro(c, 'is', v) }
  in(c, v) { return this.filtro(c, 'in', v) }
  like(c, v) { return this.filtro(c, 'like', v) }
  ilike(c, v) { return this.filtro(c, 'ilike', v) }

  not(columna, operador, valor) {
    this.filtros.push((fila) => !cumple(fila, columna, operador, valor))
    return this
  }

  or(expresion) {
    this.filtros.push(compilarLogico(expresion, 'or'))
    return this
  }

  order(columna, { ascending = true } = {}) {
    this.ordenes.push({ columna, ascending })
    return this
  }

  limit(n) {
    this.limite = n
    return this
  }

  single() {
    this.unica = true
    return this
  }

  maybeSingle() {
    this.unica = 'quizas'
    return this
  }

  coincide(fila) {
    return this.filtros.every((f) => f(fila))
  }

  ejecutar() {
    // Igual que la RLS de Supabase: estas escrituras solo se hacen por RPC.
    // Insert falla; update/delete no afectan a ninguna fila (como PostgREST).
    const bloqueadas = SOLO_POR_RPC[this.nombreTabla] ?? []
    if (bloqueadas.includes(this.operacion)) {
      if (this.operacion === 'insert') {
        return {
          data: null,
          error: { message: `new row violates row-level security policy for table "${this.nombreTabla}"`, code: '42501' },
        }
      }
      return { data: this.devolverFilas ? [] : null, error: null }
    }

    const filas = tabla(this.nombreTabla)
    let afectadas

    if (this.operacion === 'insert') {
      const lista = Array.isArray(this.payload) ? this.payload : [this.payload]
      afectadas = lista.map((d) => ({ ...valoresPorDefecto(this.nombreTabla), ...prepararEscritura(d) }))
      filas.push(...afectadas)
      guardar()
    } else if (this.operacion === 'update') {
      const cambios = prepararEscritura(this.payload)
      afectadas = filas.filter((f) => this.coincide(f))
      afectadas.forEach((f) => Object.assign(f, cambios))
      guardar()
    } else if (this.operacion === 'delete') {
      afectadas = filas.filter((f) => this.coincide(f))
      const ids = new Set(afectadas.map((f) => f.id))
      reemplazarTabla(this.nombreTabla, filas.filter((f) => !ids.has(f.id)))
      for (const [hija, fk] of CASCADAS[this.nombreTabla] ?? []) {
        reemplazarTabla(hija, tabla(hija).filter((f) => !ids.has(f[fk])))
      }
      for (const [otra, fk] of PONER_A_NULL[this.nombreTabla] ?? []) {
        tabla(otra).forEach((f) => {
          if (ids.has(f[fk])) f[fk] = null
        })
      }
      guardar()
    } else {
      afectadas = puedeLeer(this.nombreTabla) ? filas.filter((f) => this.coincide(f)) : []
    }

    if (this.operacion !== 'select' && !this.devolverFilas) {
      return { data: null, error: null }
    }

    let resultado = afectadas
    if (this.ordenes.length) {
      resultado = [...resultado].sort((a, b) => {
        for (const { columna, ascending } of this.ordenes) {
          const va = a[columna]
          const vb = b[columna]
          if (va == null && vb == null) continue
          // Como Postgres: los null van al final en ascendente y al principio en descendente
          if (va == null) return ascending ? 1 : -1
          if (vb == null) return ascending ? -1 : 1
          const c = compararParaOrden(va, vb)
          if (c !== 0) return ascending ? c : -c
        }
        return 0
      })
    }
    if (this.limite != null) resultado = resultado.slice(0, this.limite)

    const data = resultado.map((f) => prepararLectura(proyectar(this.nombreTabla, copiar(f), this.columnas)))

    if (this.unica) {
      if (data.length === 1) return { data: data[0], error: null }
      if (data.length === 0 && this.unica === 'quizas') return { data: null, error: null }
      return {
        data: null,
        error: { message: data.length === 0 ? 'No se encontró ningún registro' : 'Se encontró más de un registro', code: 'PGRST116' },
      }
    }

    return { data, error: null }
  }

  then(resolver, rechazar) {
    return esperar()
      .then(() => {
        try {
          return this.ejecutar()
        } catch (err) {
          return { data: null, error: { message: err.message } }
        }
      })
      .then(resolver, rechazar)
  }
}

export const desde = (nombreTabla) => new Consulta(nombreTabla)
