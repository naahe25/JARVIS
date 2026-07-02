import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// J.A.R.V.I.S. frontend — React Three Fiber cinematic control room on port 3000
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2000,
  },
})
