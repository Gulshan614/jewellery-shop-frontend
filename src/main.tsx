import '@fontsource-variable/inter'
import '@fontsource-variable/source-serif-4'
import '@fontsource/cinzel/500.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { AuthProvider } from './auth/AuthContext'
import { PageBoundary } from './components/PageBoundary'
import './index.css'
import './stores/ui' // applies the saved theme before the first paint

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Do not retry auth, permission, validation or not-found errors.
      retry: (failures, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status
        if (status && status >= 400 && status < 500) return false
        return failures < 2
      },
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <PageBoundary>
            <App />
          </PageBoundary>
          <Toaster
            position="top-right"
            toastOptions={{
              style: { fontSize: '0.875rem', border: '1px solid var(--color-line)', color: 'var(--color-ink)', background: 'var(--color-surface)' },
              success: { iconTheme: { primary: '#23744a', secondary: '#fff' } },
              error: { iconTheme: { primary: '#b3382c', secondary: '#fff' }, duration: 6000 },
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
