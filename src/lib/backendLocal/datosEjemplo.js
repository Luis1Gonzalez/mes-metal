// Datos de ejemplo con los que arranca la demo (y el desarrollo en local).
// Las fechas se calculan respecto al momento de crearlos, para que la demo
// siempre parezca "viva".
import { siguienteCodigoLote } from '../../utils/codigoLote'

export const PASSWORD_DEMO = 'demo1234'

// Igual que la tabla fases_produccion de supabase/migrations
// "Pendiente" (Lanzado a producción) ya no es parte del proceso: se conserva
// solo para lotes e historial antiguos (en_proceso = false)
const FASES = [
  ['Pendiente', '#64748b', 'Lanzado a producción', false], ['Punzonado', '#0284c7'],
  ['Plegado', '#4338ca'], ['Soldadura', '#65a30d'], ['Pintura', '#c026d3'],
  ['Montaje', '#92400e'], ['Verificación', '#db2777'], ['Almacén', '#475569'], ['Despacho', '#1d4ed8'],
].map(([nombre, color, nombre_visible = null, en_proceso = true], i) => ({ nombre, orden: i + 1, nombre_visible, color, en_proceso }))
const NOMBRES_FASES = FASES.filter((f) => f.en_proceso).map((f) => f.nombre)

export const USUARIOS_DEMO = [
  { id: 'u-programador-1', email: 'programador@demo.local', nombre: 'Laura Martín', role: 'programador', descripcion: 'Se asigna lotes, los programa y los deja en estantería.' },
  { id: 'u-programador-2', email: 'programador2@demo.local', nombre: 'Javier Ruiz', role: 'programador', descripcion: 'Segundo programador, para ver lotes asignados a otro.' },
  { id: 'u-jefe-seccion', email: 'jefeseccion@demo.local', nombre: 'Marta Gómez', role: 'jefe_seccion', descripcion: 'Crea lotes y supervisa la sección.' },
  { id: 'u-jefe-turno', email: 'jefeturno@demo.local', nombre: 'Carlos Pérez', role: 'jefe_turno', descripcion: 'Avanza los lotes por las fases de producción.' },
  { id: 'u-jefe-procesos', email: 'jefeprocesos@demo.local', nombre: 'Sergio López', role: 'jefe_procesos', descripcion: 'Consulta el estado y el historial de los lotes.' },
  { id: 'u-operario', email: 'operario@demo.local', nombre: 'Andrés Vidal', role: 'operario', descripcion: 'Operario de punzonadora: solo gestiona chapa y retales.' },
  { id: 'u-admin', email: 'admin@demo.local', nombre: 'Elena Navarro', role: 'admin', descripcion: 'Acceso completo y gestión de usuarios y roles.' },
]

const base = import.meta.env.BASE_URL
const archivoPublico = (nombre) => `${base}demo/${nombre}`

const haceHoras = (horas) => new Date(Date.now() - horas * 3600_000).toISOString()
const haceDias = (dias) => haceHoras(dias * 24)
const soloFecha = (iso) => iso.slice(0, 10)

let contador = 0
const id = (prefijo) => `${prefijo}-${String(++contador).padStart(4, '0')}`

// Genera el historial de fases de un lote hasta la fase indicada (incluida)
const historialHasta = (loteId, faseFinal, inicioHorasAtras, usuario = 'u-jefe-turno') => {
  const hasta = NOMBRES_FASES.indexOf(faseFinal)
  const paso = inicioHorasAtras / (hasta + 1.5)
  return NOMBRES_FASES.slice(0, hasta + 1).map((fase, i) => ({
    id: id('hist'),
    lote_id: loteId,
    fase,
    fecha_cambio: haceHoras(inicioHorasAtras - i * paso),
    cambiado_por: i === 0 ? 'u-programador-1' : usuario,
  }))
}

export const crearDatosEjemplo = () => {
  contador = 0

  const lote = (datos) => ({
    id: id('lote'),
    estado: 'pendiente',
    creado_por: 'u-jefe-seccion',
    programador_id: null,
    fecha_inicio_programacion: null,
    fecha_finalizacion: null,
    fecha_completado: null,
    puesto: null,
    escaneo_url: null,
    fase_actual: null,
    archivado: false,
    ...datos,
  })

  const escaneo = archivoPublico('escaneo-ejemplo.svg')

  const lotes = [
    lote({ codigo: '26LOTE 31/32_1', created_at: haceHoras(3) }),
    lote({ codigo: '26LOTE 30/32_2', created_at: haceHoras(20) }),
    lote({
      codigo: '26LOTE 29/30_1', estado: 'programando', programador_id: 'u-programador-1',
      fecha_inicio_programacion: haceHoras(5), created_at: haceDias(1),
    }),
    lote({
      codigo: '26LOTE 28/30_1', estado: 'programando', programador_id: 'u-programador-2',
      fecha_inicio_programacion: haceHoras(26), created_at: haceDias(2),
    }),
    lote({
      codigo: '26LOTE 27/28_2', estado: 'programado', programador_id: 'u-programador-1',
      fecha_inicio_programacion: haceDias(2.5), fecha_finalizacion: haceDias(2), puesto: 4,
      escaneo_url: escaneo, created_at: haceDias(3),
    }),
    lote({
      codigo: '26LOTE 26/28_1', estado: 'programado', programador_id: 'u-programador-2',
      fecha_inicio_programacion: haceDias(3.5), fecha_finalizacion: haceDias(3), puesto: 11,
      escaneo_url: escaneo, created_at: haceDias(4),
    }),
  ]

  const enProduccion = [
    { codigo: '26LOTE 25/26_1', fase: 'Punzonado', horas: 6, dias: 5 },
    { codigo: '26LOTE 24/26_2', fase: 'Plegado', horas: 40, dias: 6 },
    { codigo: '26LOTE 22/24_1', fase: 'Pintura', horas: 90, dias: 8 },
  ]

  const historial = []

  enProduccion.forEach(({ codigo, fase, horas, dias }, i) => {
    const l = lote({
      codigo, estado: 'programado', programador_id: i % 2 ? 'u-programador-2' : 'u-programador-1',
      fecha_inicio_programacion: haceDias(dias), fecha_finalizacion: haceHoras(horas + 2),
      escaneo_url: escaneo, fase_actual: fase, created_at: haceDias(dias + 1),
    })
    lotes.push(l)
    historial.push(...historialHasta(l.id, fase, horas))
  })

  const finalizados = [
    { codigo: '26LOTE 20/22_1', diasCompletado: 4, archivado: false },
    { codigo: '26LOTE 18/20_2', diasCompletado: 12, archivado: true },
    { codigo: '26LOTE 12/15_1', diasCompletado: 45, archivado: false },
  ]

  finalizados.forEach(({ codigo, diasCompletado, archivado }) => {
    const horasTotales = (diasCompletado + 6) * 24
    const l = lote({
      codigo, estado: 'finalizada', programador_id: 'u-programador-1',
      fecha_inicio_programacion: haceDias(diasCompletado + 8),
      fecha_finalizacion: haceDias(diasCompletado + 7), escaneo_url: escaneo,
      fase_actual: 'Despacho', fecha_completado: haceDias(diasCompletado),
      archivado, created_at: haceDias(diasCompletado + 9),
    })
    lotes.push(l)
    historial.push(...historialHasta(l.id, 'Despacho', horasTotales))
  })

  const loteId = (codigo) => lotes.find((l) => l.codigo === codigo).id

  // Catálogo de ingenieros (Dibujado por / Responsable)
  const ingenieros = ['Nuria Blanco', 'Hugo Ferrer', 'Laura Martín', 'Javier Ruiz', 'Marta Gómez', 'Rubén Castillo']
    .map((nombre) => ({ id: id('ing'), nombre, activo: nombre !== 'Rubén Castillo', created_at: haceDias(90) }))
  const idIngeniero = (nombre) => ingenieros.find((i) => i.nombre === nombre).id

  const incidencias = [
    {
      lote: '26LOTE 12/15_1', dias: 50, reportado: 'u-jefe-turno', dibujado: 'Hugo Ferrer', responsable: 'Laura Martín', minutos: 45,
      descripcion: 'Error de posicionamiento en punzón de estación 12, requiere ajuste en el programa.',
      piezas: ['PZ-1027-A', 'PZ-1028-A'],
    },
    {
      lote: '26LOTE 24/26_2', dias: 1, reportado: 'u-jefe-turno', dibujado: 'Nuria Blanco', responsable: 'Nuria Blanco', minutos: null,
      descripcion: 'Cota de plegado incorrecta en el plano recibido de Ingeniería.',
      piezas: ['PZ-2014-B'],
    },
    {
      lote: '26LOTE 22/24_1', dias: 3, reportado: 'u-jefe-seccion', dibujado: 'Hugo Ferrer', responsable: 'Javier Ruiz', minutos: 30,
      descripcion: 'Referencia de material no coincide con la ficha técnica.',
      piezas: ['PZ-2019-B', 'PZ-2020-B', 'PZ-2021-B'],
    },
    {
      lote: '26LOTE 20/22_1', dias: 9, reportado: 'u-programador-1', dibujado: 'Nuria Blanco', responsable: 'Marta Gómez', minutos: 120,
      descripcion: 'Pieza con medida distinta a la especificada en el pedido original.',
      piezas: ['PZ-1903-C'],
    },
    // Creadas mientras se programaban (son las que se ven en la tarjeta del lote)
    {
      lote: '26LOTE 29/30_1', horas: 2, reportado: 'u-programador-1', dibujado: 'Hugo Ferrer', responsable: 'Hugo Ferrer', minutos: null,
      descripcion: 'Falta el plano de la pieza 7 en el pedido; pedido a Ingeniería.',
      piezas: ['PZ-3107-A'],
    },
    {
      lote: '26LOTE 24/26_2', horas: 50, reportado: 'u-programador-2', dibujado: 'Nuria Blanco', responsable: 'Javier Ruiz', minutos: 25,
      descripcion: 'El espesor del plano no coincide con el material en stock; se programa en 1,5 mm.',
      piezas: ['PZ-2011-B', 'PZ-2012-B'],
    },
  ].map((i) => ({
    id: id('inc'),
    lote_id: loteId(i.lote),
    fecha_reporte: soloFecha(i.horas != null ? haceHoras(i.horas) : haceDias(i.dias)),
    reportado_por: i.reportado,
    dibujado_por_id: idIngeniero(i.dibujado),
    responsable_id: idIngeniero(i.responsable),
    tiempo_resolucion_minutos: i.minutos,
    descripcion: i.descripcion,
    piezas_afectadas: i.piezas,
    imagenes_urls: [],
    created_at: i.horas != null ? haceHoras(i.horas) : haceDias(i.dias),
  }))

  // Programadores involucrados (informativo) en el lote que Laura está programando
  const lote_involucrados = [
    { lote_id: loteId('26LOTE 29/30_1'), usuario_id: 'u-programador-2' },
  ]

  // Notas por fase de los jefes (fase = la del lote al escribirlas)
  const nota = (codigo, fase, autor, horas, texto) => ({
    id: id('nota'), lote_id: loteId(codigo), fase, autor_id: autor, texto,
    created_at: haceHoras(horas), editado_at: null,
  })
  const lote_notas = [
    nota('26LOTE 24/26_2', 'Punzonado', 'u-jefe-turno', 30, 'Bobina de 1,2 mm a punto de acabarse, avisado almacén.'),
    nota('26LOTE 24/26_2', 'Plegado', 'u-jefe-seccion', 3, 'Revisar cotas de las piezas 14 a 16 antes de seguir.'),
    nota('26LOTE 22/24_1', 'Pintura', 'u-jefe-procesos', 10, 'Color RAL 7035 confirmado con el cliente.'),
  ]

  // Códigos con el formato actual (LOTE DDMMAA-N) según el día de creación y
  // prioridad inicial por antigüedad (los nuevos van al final).
  // Se asignan después de enlazar las relaciones, que usan los códigos provisionales.
  const asignados = []
  ;[...lotes]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .forEach((l, i) => {
      l.codigo = siguienteCodigoLote(asignados, new Date(l.created_at))
      l.prioridad = i + 1
      asignados.push(l.codigo)
    })

  const piezas_estandar = [
    ['PE-001', 'Pletina perforada estándar', 'CNC-1021', 'pieza-pletina.svg'],
    ['PE-002', 'Refuerzo de anclaje', 'CNC-1034', 'pieza-refuerzo.svg'],
    ['PE-003', 'Panel lateral 2100', 'CNC-1102', 'pieza-panel.svg'],
    ['PE-004', 'Escuadra de montaje', 'CNC-1150', null],
    ['PE-005', 'Tapa registro 300x300', 'CNC-1203', null],
  ].map(([codigo, nombre, cnc_numero, imagen]) => ({
    id: id('pieza'),
    codigo,
    nombre,
    cnc_numero,
    imagen_url: imagen ? archivoPublico(imagen) : null,
    plano_url: null,
    programa_cnc_url: null,
    xml_url: null,
    zip_url: null,
    created_at: haceDias(60),
  }))

  const herramientas = [
    ['punzon', 'P-RD-10', 'Redondo', 'Ø10', 4, 2, 'Armario A1'],
    ['punzon', 'P-RD-6', 'Redondo', 'Ø6', 2, 3, 'Armario A1'],
    ['punzon', 'P-CU-20', 'Cuadrado', '20x20', 3, 1, 'Armario A2'],
    ['punzon', 'P-OB-30', 'Oblongo', '30x8', 2, 1, 'Armario A2'],
    ['punzon', 'P-RE-50', 'Rectangular', '50x5', 1, 1, 'Armario A3'],
    ['punzon', 'P-RD-3', 'Redondo (multitool)', 'Ø3', 2, 1, 'Cajón MT'],
    ['punzon', 'P-RD-4', 'Redondo (multitool)', 'Ø4', 2, 1, 'Cajón MT'],
    ['punzon', 'P-RD-5', 'Redondo (multitool)', 'Ø5', 1, 1, 'Cajón MT'],
    ['matriz', 'M-RD-10', 'Redonda', 'Ø10,2', 3, 2, 'Armario B1'],
    ['matriz', 'M-RD-6', 'Redonda', 'Ø6,2', 2, 2, 'Armario B1'],
    ['matriz', 'M-CU-20', 'Cuadrada', '20,2x20,2', 2, 1, 'Armario B2'],
    ['matriz', 'M-OB-30', 'Oblonga', '30,2x8,2', 1, 1, 'Armario B2'],
  ].map(([tipo, codigo, descripcion, medida, stock, stock_minimo, ubicacion]) => ({
    id: id('herr'), tipo, codigo, descripcion, medida, stock, stock_minimo, ubicacion,
  }))

  const tipoEstacion = (n) => (n % 5 === 0 ? 'C' : n % 2 === 0 ? 'B' : 'A')
  // Punzones montados (nunca más posiciones que unidades en stock)
  const ocupadas = {
    1: 'P-RD-10', 2: 'P-CU-20', 3: 'P-OB-30', 5: 'P-RE-50', 6: 'P-RD-6',
    8: 'P-RD-10', 10: 'P-CU-20', 13: 'P-OB-30', 17: 'P-RD-6',
  }
  const idPunzon = (codigo) => (codigo ? herramientas.find((h) => h.codigo === codigo).id : null)

  const torreta_posiciones = []
  for (let n = 1; n <= 20; n++) {
    if (n === 11 || n === 15) {
      const subposiciones = n === 11 ? 3 : 8 // la multitool 11 tiene 3 y la 15 tiene 8
      for (let s = 1; s <= subposiciones; s++) {
        torreta_posiciones.push({
          id: id('torr'), numero_estacion: `${n}-${s}`, tipo: 'MT', es_index: false,
          herramienta_id: s <= (n === 11 ? 2 : 3) ? idPunzon(`P-RD-${s + 2}`) : null,
        })
      }
    } else {
      torreta_posiciones.push({
        id: id('torr'), numero_estacion: String(n), tipo: tipoEstacion(n),
        es_index: n === 5 || n === 20, herramienta_id: idPunzon(ocupadas[n]),
      })
    }
  }

  const chapas_stock = [
    ['Acero galvanizado', 0.8, 1250, 2500],
    ['Acero galvanizado', 1.2, 1250, 2500],
    ['Acero galvanizado', 1.5, 1500, 3000],
    ['Acero inoxidable', 1, 1250, 2500],
    ['Acero inoxidable', 1.5, 1500, 3000],
    ['Aluminio', 2, 1250, 2500],
  ].map(([material, espesor, ancho, largo]) => ({
    id: id('chapa'), material, espesor, ancho, largo, created_at: haceDias(30),
  }))

  const chapas_retales = [
    ['Acero galvanizado', 1.2, 600, 1100, 3],
    ['Acero galvanizado', 1.2, 400, 900, 1],
    ['Acero galvanizado', 1.5, 750, 1500, 2],
    ['Acero inoxidable', 1, 500, 800, 4],
    ['Aluminio', 2, 300, 1200, 1],
  ].map(([material, espesor, ancho, largo, cantidad], i) => ({
    id: id('retal'), codigo: `RET-${String(i + 1).padStart(4, '0')}`,
    material, espesor, ancho, largo, cantidad, created_at: haceDias(10 - i),
  }))

  // Consumibles de oficina: catálogo y peticiones en sus tres estados
  const consumibles = [
    ['Folios A4', 'cajas', 2, true, 3],
    ['Tóner impresora oficina', 'unidades', 1, true, 1],
    ['Cinta de embalar', 'rollos', 6, true, 2],
    ['Rotuladores permanentes', 'cajas', 1, false, null],
    ['Etiquetas adhesivas', 'rollos', 4, false, null],
    ['Guantes de trabajo', 'cajas', 3, true, 1],
  ].map(([nombre, unidad, stock, favorito, stock_minimo]) => ({
    id: id('cons'), nombre, unidad, stock, favorito, stock_minimo, created_at: haceDias(40),
  }))
  const idConsumible = (nombre) => consumibles.find((c) => c.nombre === nombre).id
  const peticion = (nombre, cantidad, estado, solicitante, horas, recibida = 0) => ({
    id: id('pet'), consumible_id: idConsumible(nombre), cantidad, estado, nota: null,
    solicitado_por: solicitante, created_at: haceHoras(horas),
    pedido_por: estado !== 'a_pedir' ? 'u-jefe-seccion' : null,
    pedido_at: estado !== 'a_pedir' ? haceHoras(horas - 2) : null,
    recibido_por: estado === 'recibido' ? 'u-jefe-seccion' : null,
    recibido_at: estado === 'recibido' ? haceHoras(horas - 20) : null,
    cantidad_recibida: estado === 'recibido' ? cantidad : recibida,
  })
  const peticiones_consumible = [
    peticion('Folios A4', 5, 'a_pedir', 'u-programador-1', 2),
    peticion('Rotuladores permanentes', 2, 'a_pedir', 'u-programador-2', 26),
    peticion('Tóner impresora oficina', 2, 'pedido', 'u-programador-2', 50),
    peticion('Guantes de trabajo', 4, 'pedido', 'u-jefe-seccion', 70, 1), // llegó una parte
    peticion('Cinta de embalar', 6, 'recibido', 'u-programador-1', 100),
  ]

  return {
    profiles: USUARIOS_DEMO.map(({ id, nombre, role }) => ({ id, nombre, role })),
    fases_produccion: FASES,
    lotes,
    lote_fases_historial: historial,
    lote_involucrados,
    lote_notas,
    ingenieros,
    incidencias,
    piezas_estandar,
    herramientas,
    torreta_posiciones,
    chapas_stock,
    chapas_retales,
    consumibles,
    peticiones_consumible,
    avisos: [],
  }
}
