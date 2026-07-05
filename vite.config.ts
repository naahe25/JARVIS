import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// J.A.R.V.I.S. frontend — React Three Fiber cinematic control room on port 3000
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    // Proxy the browser to the local backends so the live-AI pipeline avoids CORS.
    //  /agent  → Hermes orchestration daemon (:3002)  — PRIMARY reasoning backend
    //  /ollama → Ollama (:11434)                       — automatic fallback only
    proxy: {
      '/agent': {
        target: (globalThis as any).process?.env?.HERMES_HTTP_URL || 'http://localhost:3002',
        changeOrigin: true,
      },
      '/ollama': {
        target: (globalThis as any).process?.env?.OLLAMA_URL || 'http://localhost:11434',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/ollama/, ''),
      },
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2000,
  },
})
