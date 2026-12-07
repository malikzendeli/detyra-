import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // /api calls go to the Express back end during development
  server: { proxy: { '/api': 'http://localhost:3001' } },
})
