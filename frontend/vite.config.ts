import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { readFileSync } from 'node:fs'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'ENCG Fès ERP',
        short_name: 'ENCG ERP',
        description: 'University Management System for ENCG Fès',
        theme_color: '#133A72',
        background_color: '#FCFBF8',
        display: 'standalone',
        shortcuts: [
          { name: 'Notes', short_name: 'Notes', url: '/student/grades', description: 'Consulter les notes' },
          { name: 'Convocations', short_name: 'Convocs', url: '/student/convocations' },
          { name: 'Justificatif', short_name: 'Absence', url: '/student/absences' },
          { name: 'Carte Étudiant', short_name: 'Carte QR', url: '/student/card', description: 'Carte officielle et QR Code' },
        ],
        icons: [
          {
            src: '/pwa-icon.svg',
            sizes: '192x192 512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      devOptions: {
        enabled: true
      },
      workbox: {
        // Precache the application shell; fetch feature bundles only when visited.
        manifestTransforms: [async (entries) => {
          const html = readFileSync(path.resolve(import.meta.dirname, 'dist/index.html'), 'utf8')
          const initialScripts = new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^" ]+\.js)"/g)].map(match => match[1]))
          return {
            manifest: entries.filter(entry => !entry.url.endsWith('.js') || initialScripts.has(entry.url.replace(/^\//, ''))),
            warnings: [],
          }
        }],
        runtimeCaching: [{
          urlPattern: /\/assets\/.*\.js$/,
          handler: 'CacheFirst',
          options: { cacheName: 'encg-feature-scripts', expiration: { maxEntries: 128, maxAgeSeconds: 30 * 24 * 60 * 60 } },
        }],
      },
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@features': path.resolve(import.meta.dirname, './src/features'),
      '@shared': path.resolve(import.meta.dirname, './src/shared'),
      '@stores': path.resolve(import.meta.dirname, './src/stores'),
      '@app': path.resolve(import.meta.dirname, './src/app'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: ['erp.irsale.fr', '.irsale.fr', 'localhost'],
    proxy: {
      '/api': {
        target: process.env.E2E_API_PROXY_URL || (process.env.CI ? 'http://127.0.0.1:8000' : 'http://encg_nginx:80'),
        changeOrigin: true,
      },
      '/storage': {
        target: process.env.E2E_API_PROXY_URL || (process.env.CI ? 'http://127.0.0.1:8000' : 'http://encg_nginx:80'),
        changeOrigin: true,
      },
      '/broadcasting': {
        target: 'http://reverb:8080',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/api': {
        target: process.env.E2E_API_PROXY_URL || (process.env.CI ? 'http://127.0.0.1:8000' : 'http://encg_nginx:80'),
        changeOrigin: true,
      },
      '/storage': {
        target: process.env.E2E_API_PROXY_URL || (process.env.CI ? 'http://127.0.0.1:8000' : 'http://encg_nginx:80'),
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts'
          if (id.includes('lucide-react')) return 'vendor-icons'
          if (id.includes('@tanstack/react-query')) return 'vendor-query'
          if (id.includes('i18next')) return 'vendor-i18n'
          if (id.includes('framer-motion')) return 'vendor-motion'
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) return 'vendor-react'
          return undefined
        },
      },
    },
  },
})
