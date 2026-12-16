import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { initSentry } from './shared/lib/sentry'
import { installNativeApkBlobDownloadInterceptor } from './shared/lib/mobileAuth'
import App from './App'
import { ThemeProvider } from './shared/components/layout/ThemeProvider'
import { AuthenticatedQueryProvider } from './shared/components/layout/AuthenticatedQueryProvider'
// [FE-02] Use the proper standalone ErrorBoundary component
import { ErrorBoundary } from './shared/components/ui/ErrorBoundary'
import './index.css'
import './app/i18n'

// Register PWA Service Worker
import { registerSW } from 'virtual:pwa-register'

initSentry()
installNativeApkBlobDownloadInterceptor()
registerSW({ immediate: true })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthenticatedQueryProvider>
          <ThemeProvider defaultTheme="system" storageKey="encg-ui-theme">
            <App />
          </ThemeProvider>
        </AuthenticatedQueryProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
