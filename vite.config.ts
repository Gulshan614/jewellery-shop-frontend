import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

// In development the dev server forwards /api calls to the Spring Boot backend,
// so the browser talks to one origin and no CORS setup is needed.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backend = env.VITE_DEV_BACKEND_URL || 'http://localhost:8080'
  // Drop the browser's Origin header so Spring treats proxied calls as same-origin
  // and the backend's CORS_ALLOWED_ORIGINS does not need the dev server's address.
  const toBackend: ProxyOptions = {
    target: backend,
    changeOrigin: true,
    configure: (proxy) => proxy.on('proxyReq', (req) => req.removeHeader('origin')),
  }
  return {
    plugins: [react(), tailwindcss()],
    build: {
      // three.js with React Three Fiber (~1 MB) is its own chunk, loaded when the dashboard ring scrolls into view.
      chunkSizeWarningLimit: 1050,
      rollupOptions: {
        output: {
          // Vite 8 bundles with Rolldown, which takes the function form.
          manualChunks(id: string) {
            if (/node_modules[/\\](react|react-dom|react-router|react-router-dom|scheduler)[/\\]/.test(id)) return 'react'
            if (/node_modules[/\\](@tanstack|axios|react-hook-form|zod|@hookform)[/\\]/.test(id)) return 'data'
            return undefined
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': toBackend,
        '/gateway.html': toBackend,
        '/personal-upi.html': toBackend,
        '/personal-qr.js': toBackend,
      },
    },
  }
})
