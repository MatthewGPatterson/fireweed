import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves a project site from /<repo>/, so the deploy workflow sets BASE_PATH=/fireweed/.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    // Installable, and usable without a signal: the app shell is precached; bloom data is network-first so the
    // last copy shows offline; photos and map tiles are kept as they're seen.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Fireweed',
        short_name: 'Fireweed',
        description: 'When and where BC’s alpine meadows are in bloom.',
        lang: 'en-CA',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#1f1d1b',
        theme_color: '#1f1d1b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Photos, data and map files are cached as they're seen; a font's extra characters only when a page needs them.
        globIgnores: ['**/node_modules/**', 'data/**', 'photos/**', 'map/**', 'fonts/*-ext.woff2'],
        navigateFallback: `${base}index.html`,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: { cacheName: 'fireweed-data', networkTimeoutSeconds: 4, expiration: { maxEntries: 80 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/photos/'),
            handler: 'CacheFirst',
            // Each photo comes in up to five sizes (scripts/photos/variants.py); a screen loads one of them.
            options: { cacheName: 'fireweed-photos', expiration: { maxEntries: 160, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/fonts/'),
            handler: 'CacheFirst',
            options: { cacheName: 'fireweed-fonts', expiration: { maxEntries: 20 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/map/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fireweed-map', expiration: { maxEntries: 300 } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 's3.amazonaws.com' || url.hostname.endsWith('.amazonaws.com'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fireweed-terrain',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
