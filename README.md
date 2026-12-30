# MES-metal

Sistema de ejecución de fabricación (MES) para un taller de chapa con punzonadora CNC. Gestiona los lotes de programación y sus fases de producción, la chapa y los retales, las herramientas y la torreta, las piezas estándar, las incidencias y los consumibles de oficina, con permisos por rol y avisos en tiempo real.

> 🚧 En desarrollo: el objetivo es que llegue a ser un MES completo.

**Demo:** https://luis1gonzalez.github.io/mes-metal/

La demo funciona sin servidor: los datos se guardan en tu navegador y empiezan con datos de ejemplo. En la pantalla de entrada hay un perfil por rol (contraseña `demo1234` para todos) y un botón para restaurar los datos de ejemplo. Personas, empresas y datos son inventados.

![Tablero de lotes](docs/capturas/tablero-lotes.png)

| | |
|---|---|
| ![Panel principal](docs/capturas/panel.png) | ![Tema claro](docs/capturas/tablero-lotes-claro.png) |
| Panel: cada rol ve solo sus secciones | Tema claro y oscuro |
| ![Deshacer fase](docs/capturas/deshacer-fase.png) | ![Aviso en tiempo real](docs/capturas/aviso-tiempo-real.png) |
| Deshacer fase: el servidor explica qué pasará | Avisos en tiempo real (Supabase Realtime) |
| ![Torreta](docs/capturas/torreta.png) | ![Retales](docs/capturas/retales.png) |
| Torreta con punzones del inventario | Retales desde la punzonadora |
| ![Incidencia](docs/capturas/incidencia.png) | ![Usuarios](docs/capturas/usuarios.png) |
| Incidencias con PDF y enlace al lote | Gestión de usuarios y roles |

## Funcionalidades

**Lotes**
- Código automático `LOTE DDMMAA-N` generado en el servidor (único, sin repetirse aunque se creen a la vez) y editable mientras el lote está pendiente.
- Flujo completo: pendiente → programando → en estantería (puesto 1–27) → fases de producción → entregado → archivado.
- Fases en una tabla ordenada (Punzonado, Plegado, Soldadura… Verificación, Almacén, Despacho), cada una con su color.
- Tablero con filtros por estado y fase, buscador, prioridad manual con arrastrar y soltar y semana ISO en curso.
- Deshacer fase con botón de mantener pulsado; el servidor decide con el historial real si vuelve a la fase anterior, saca el lote de producción a un puesto libre o lo reabre.
- Programadores involucrados, notas por fase para los jefes, historial de fases e informes PDF (de lote y de producción por fase).

**Resto de secciones**
- **Incidencias:** catálogo de ingenieros, edición, PDF con imágenes, enlace al lote y exportación CSV.
- **Herramientas:** inventario de punzones y matrices; torreta de 20 estaciones (dos multitool) montada con punzones del inventario, sin superar su stock.
- **Chapa:** formatos en stock y retales con alta rápida, sumar y restar y agrupación por material y espesor.
- **Consumibles:** peticiones a pedir → pedido → recibido (al recibir se suma al stock), favoritos con stock mínimo y avisos en tiempo real.
- **Piezas estándar** con plano, programa CNC e imagen; **Paneladora** (en construcción).
- **Usuarios:** el administrador asigna roles; quien se registra no tiene acceso hasta entonces.
- Modo claro y oscuro, aviso de sesión caducada y de pérdida de conexión con el servidor.

**Roles:** programador, jefe de turno, jefe de sección, jefe de procesos, operario de punzonadora y administrador.

## Arquitectura

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, jsPDF y dnd-kit.
- **Backend:** Supabase (PostgreSQL, Auth, Storage y Realtime).
- **La seguridad está en la base de datos.** Todas las tablas tienen Row Level Security. Los cambios de estado (tomar un lote, avanzar o deshacer una fase, recibir un pedido…) solo se pueden hacer con funciones `security definer`, que comprueban rol, dueño y estado. El frontend solo oculta botones.
- **Reglas de permisos en un único sitio del frontend** ([src/config/permisos.js](src/config/permisos.js), `puede(rol, accion)`), con las mismas reglas en las políticas SQL.
- **Esquema reproducible desde cero** en [supabase/migrations](supabase/migrations) y datos de ejemplo en [supabase/seed.sql](supabase/seed.sql).
- **Avisos:** los generan triggers en la tabla `avisos`, la app los recibe por Realtime y la RLS decide quién ve cada uno (por usuario o por rol).
- **Demo sin servidor:** [src/lib/backendLocal](src/lib/backendLocal) imita la parte de `supabase-js` que usa la app: consultas con relaciones, las mismas funciones RPC, las mismas restricciones y Realtime en la propia pestaña. Las páginas no saben si hablan con Supabase o con el navegador.

```
src/
  config/        permisos.js (roles y reglas), secciones.js (panel y rutas)
  context/       sesión y perfil, catálogo de fases
  pages/         una página por sección
  components/    lotes/, incidencias/, herramientas/, chapa/ y comunes
  lib/           cliente de Supabase y backend local de la demo
  utils/         fechas, códigos de lote y generación de PDF
supabase/
  migrations/    esquema, RLS, funciones y triggers
  seed.sql       usuarios demo y datos de ejemplo
```

## Arrancarlo

Requisitos: Node 22. Para usar Supabase en local, además, Docker Desktop.

### Modo demo (sin servidor)

```bash
npm install
npm run dev
```

Abre http://localhost:5173 y entra con cualquiera de los perfiles de ejemplo.

### Con Supabase en local

```bash
npm install
npm run db:start                                         # Supabase en Docker: aplica migraciones y seed.sql
npx supabase status --env --output-format text           # muestra API_URL y PUBLISHABLE_KEY
```

Crea `.env.supabase.local` con esos dos valores:

```
VITE_SUPABASE_URL=http://127.0.0.1:XXXXX
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Y arranca la app contra Supabase:

```bash
npm run dev:supabase
```

Los usuarios de `seed.sql` son los mismos que en la demo (`programador@demo.local`, `jefeseccion@demo.local`, `admin@demo.local`…, contraseña `demo1234`). `npx supabase status` muestra también la URL del panel de administración (Studio).

`npm run db:reset` borra y recrea la base de datos. Justo después de un reset, Realtime puede tardar un poco en volver a enviar cambios; si no llegan avisos, reinicia con `npm run db:stop` y `npm run db:start`.

### Con un proyecto de Supabase en la nube

```bash
npx supabase link --project-ref <ref-del-proyecto>
npx supabase db push          # aplica las migraciones (no carga seed.sql)
```

Pon la URL y la clave pública del proyecto en `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Los usuarios se crean en el panel de Supabase (*Authentication → Users → Add user*); a cada uno se le crea su perfil sin rol. Para el primer administrador, asígnale el rol desde el *SQL Editor* (`update profiles set role = 'admin' where id = '<id>'`). A partir de ahí, los roles se asignan desde la pantalla *Usuarios*.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | App en modo demo (datos en el navegador) |
| `npm run dev:supabase` | App contra Supabase (`.env.supabase.local` o `.env`) |
| `npm run build` | Compilación de producción contra Supabase (`.env.production` + `.env`) |
| `npm run build:demo` | Compilación de la demo para GitHub Pages |
| `npm run lint` | ESLint |
| `npm run db:start` / `db:stop` / `db:reset` / `db:status` | Supabase local |

## Despliegue

Cada `push` a `main` compila la demo y la publica en GitHub Pages ([.github/workflows/demo.yml](.github/workflows/demo.yml)). La demo usa rutas con `#` (`/#/lotes`) para que recargar cualquier página funcione en Pages.

Para publicar la versión con Supabase en cualquier hosting estático, compila con `npm run build` (usa Supabase y las variables de `.env`) y configura el hosting para que todas las rutas sirvan `index.html`.
