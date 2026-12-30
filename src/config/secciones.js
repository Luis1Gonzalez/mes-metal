// Secciones de la app: el panel principal y las rutas salen de esta lista,
// así que una sección solo se ve y solo se puede abrir si el rol tiene su permiso.
import { AlertTriangle, Wrench, Package, FileStack, Layers, Users, ShoppingCart, Factory } from 'lucide-react'

export const SECCIONES = [
  {
    clave: 'lotes',
    nombre: 'Lotes',
    ruta: '/lotes',
    icono: Package,
    descripcion: 'Programación y fases de producción de los lotes',
    color: 'from-emerald-500 to-emerald-700',
    permiso: 'seccion:lotes',
  },
  {
    clave: 'incidencias',
    nombre: 'Incidencias',
    ruta: '/incidencias',
    icono: AlertTriangle,
    descripcion: 'Gestión de incidencias',
    color: 'from-amber-500 to-orange-600',
    permiso: 'seccion:incidencias',
  },
  {
    clave: 'herramientas',
    nombre: 'Herramientas',
    ruta: '/herramientas',
    icono: Wrench,
    descripcion: 'Torreta e inventario de punzones y matrices',
    color: 'from-blue-500 to-blue-700',
    permiso: 'seccion:herramientas',
  },
  {
    clave: 'piezas',
    nombre: 'Piezas Estándar',
    ruta: '/piezas-estandar',
    icono: FileStack,
    descripcion: 'Piezas frecuentes, planos y programas CNC',
    color: 'from-purple-500 to-purple-700',
    permiso: 'seccion:piezas',
  },
  {
    clave: 'chapa',
    nombre: 'Chapa',
    ruta: '/chapa',
    icono: Layers,
    descripcion: 'Stock de formatos y retales de chapa',
    color: 'from-teal-500 to-teal-700',
    permiso: 'seccion:chapa',
  },
  {
    clave: 'paneladora',
    nombre: 'Paneladora',
    ruta: '/paneladora',
    icono: Factory,
    descripcion: 'Programas e incidencias de la paneladora (en construcción)',
    color: 'from-indigo-500 to-indigo-700',
    permiso: 'seccion:paneladora',
  },
  {
    clave: 'consumibles',
    nombre: 'Consumibles',
    ruta: '/consumibles',
    icono: ShoppingCart,
    descripcion: 'Material de oficina: pedidos y stock',
    color: 'from-rose-500 to-rose-700',
    permiso: 'seccion:consumibles',
    // Quien no tiene acceso pero es de la oficina ve la tarjeta, bloqueada
    bloqueadaPara: 'seccion:lotes',
  },
  {
    clave: 'usuarios',
    nombre: 'Usuarios',
    ruta: '/usuarios',
    icono: Users,
    descripcion: 'Usuarios de la aplicación y sus roles',
    color: 'from-slate-500 to-slate-700',
    permiso: 'seccion:usuarios',
  },
]

export const seccionPorClave = (clave) => SECCIONES.find((s) => s.clave === clave)
