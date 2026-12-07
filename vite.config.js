import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  // En GitHub Pages la app vive en /mes-metal/
  base: mode === 'demo' ? '/mes-metal/' : '/',
  plugins: [
    react(),
    tailwindcss(),
  ],
}))
