import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  // BASE_PATH manda (en Netlify la demo vive en la raíz, "/"); si no se da,
  // la demo va en /mes-metal/ (GitHub Pages) y el resto en la raíz
  base: process.env.BASE_PATH ?? (mode === 'demo' ? '/mes-metal/' : '/'),
  plugins: [
    react(),
    tailwindcss(),
  ],
}))
