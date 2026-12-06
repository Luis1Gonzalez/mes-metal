# Programación de producción

Aplicación web para el departamento de producción: lotes y sus fases, incidencias, piezas estándar, herramientas (torreta e inventario) y stock de chapa.

**Demo:** https://luis1gonzalez.github.io/programacion-produccion/

## Modos de funcionamiento

| Comando | Datos | Uso |
|---|---|---|
| `npm run dev` | En el navegador, con datos de ejemplo | Desarrollo diario, sin servidor ni base de datos |
| `npm run dev:supabase` | Supabase (URL y clave en `.env`) | Probar contra la base de datos real |
| `npm run build:demo` | En el navegador, con datos de ejemplo | Build de la demo pública (GitHub Pages) |

En modo local los datos se guardan en el `localStorage` del navegador. El aviso «Versión demo» de la esquina inferior permite restaurar los datos de ejemplo. Los usuarios de ejemplo (uno por rol) aparecen en la pantalla de login; la contraseña de todos es `demo1234`.

El backend local está en [src/lib/backendLocal/](src/lib/backendLocal/) e imita la parte de `supabase-js` que usa la app, así que las páginas no saben si hablan con Supabase o con el navegador. Los datos de ejemplo están en [datosEjemplo.js](src/lib/backendLocal/datosEjemplo.js).

## Publicación de la demo

Cada `push` a `main` compila la demo y la publica en GitHub Pages ([.github/workflows/demo.yml](.github/workflows/demo.yml)).
