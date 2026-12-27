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
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            data: ['@tanstack/react-query', 'axios', 'react-hook-form', 'zod', '@hookform/resolvers'],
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
