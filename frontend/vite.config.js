import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// /api calls and uploaded photos go to the Express back end.
// The same for `npm run preview`, so the production build can be tested (Lighthouse) on this machine.
// API_URL only if the back end runs somewhere else than :3001.
const target = process.env.API_URL || 'http://localhost:3001'
const proxy = { '/api': target, '/uploads': target }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
