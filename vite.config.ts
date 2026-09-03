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
      // /agent, /db and /config all route to the Hermes daemon (:3002)
      '/agent': {
        target: (globalThis as any).process?.env?.HERMES_HTTP_URL || 'http://localhost:3002',
        changeOrigin: true,
      },
      '/db': {
        target: (globalThis as any).process?.env?.HERMES_HTTP_URL || 'http://localhost:3002',
        changeOrigin: true,
      },
      '/config': {
        target: (globalThis as any).process?.env?.HERMES_HTTP_URL || 'http://localhost:3002',
        changeOrigin: true,
      },
      // /pc → PC control server (:3003) — FILES + TERMINAL real ops
      '/pc': {
        target: (globalThis as any).process?.env?.PC_HTTP_URL || 'http://localhost:3003',
        changeOrigin: true,
        rewrite: (p: string) => p.replace(/^\/pc/, ''),
      },
      // /tts → Chatterbox cloned voice (:5002). Proxied rather than called
      // cross-origin because the FastAPI voice servers ship no CORS middleware.
      '/tts': {
        target: (globalThis as any).process?.env?.TTS_HTTP_URL || 'http://localhost:5002',
        changeOrigin: true,
        rewrite: (p: string) => p.replace(/^\/tts/, ''),
      },
      // /stt → Whisper speech-to-text (:5003)
      '/stt': {
        target: (globalThis as any).process?.env?.STT_HTTP_URL || 'http://localhost:5003',
        changeOrigin: true,
        rewrite: (p: string) => p.replace(/^\/stt/, ''),
      },
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2000,
  },
})
