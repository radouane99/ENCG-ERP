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
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
      manifest: {
        id: '/',
        name: 'ENCG Fès — Portail Universitaire ERP',
        short_name: 'ENCG Fès',
        description: 'Portail officiel étudiant, enseignant & vie associative — ENCG Fès (USMBA)',
        lang: 'fr',
        start_url: '/dashboard',
        scope: '/',
        theme_color: '#0c2340',
        background_color: '#0c2340',
        display: 'standalone',
        orientation: 'portrait',
        categories: ['education', 'productivity'],
        shortcuts: [
          { name: 'Emploi du Temps', short_name: 'Emploi', url: '/student/schedule', description: 'Consulter votre emploi du temps' },
          { name: 'Mes Notes', short_name: 'Notes', url: '/student/grades', description: 'Consulter les notes LMD' },
          { name: 'Carte Étudiant QR', short_name: 'Carte QR', url: '/student/card', description: 'Carte officielle et QR Code' },
          { name: 'Mon Club', short_name: 'Clubs', url: '/student/mon-club', description: 'Espace clubs et événements' },
        ],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ]
      },
      devOptions: {
        enabled: true
      },
      workbox: {
        // Never hijack backend API, storage, or Sanctum navigation URLs with the SPA shell
        navigateFallbackDenylist: [/^\/api\//, /^\/storage\//, /^\/sanctum\//, /^\/up$/],
        // Precache the application shell; fetch feature bundles only when visited.
        manifestTransforms: [async (entries) => {
          const html = readFileSync(path.resolve(import.meta.dirname, 'dist/index.html'), 'utf8')
          const initialScripts = new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^" ]+\.js)"/g)].map(match => match[1]))
          return {
            manifest: entries.filter(entry => !entry.url.endsWith('.js') || initialScripts.has(entry.url.replace(/^\//, ''))),
            warnings: [],
          }
        }],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'encg-feature-scripts', expiration: { maxEntries: 128, maxAgeSeconds: 30 * 24 * 60 * 60 } },
          },
          {
            urlPattern: /\/api\/(v1\/student-portal\/schedule|v1\/mobile\/student\/card|student-portal\/dashboard)/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'encg-campus-offline-api',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 32, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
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
  optimizeDeps: {
    include: ['framer-motion', 'class-variance-authority'],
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
  },
})
