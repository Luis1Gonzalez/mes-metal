import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  // En GitHub Pages la app vive en /programacion-produccion/
  base: mode === 'demo' ? '/programacion-produccion/' : '/',
  plugins: [
    react(),
    tailwindcss(),
  ],
}))
