import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// J.A.R.V.I.S. frontend — React Three Fiber cinematic control room on port 3000
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    // Everything routes through the Hermes Agent framework. The browser proxies to
    // the Hermes orchestration daemon (:3002); there is no Ollama path.
    //  /agent → Hermes daemon (:3002) — the sole reasoning backend
    proxy: {
      '/agent': {
        target: (globalThis as any).process?.env?.HERMES_HTTP_URL || 'http://localhost:3002',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2000,
  },
})
