import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'לוח אזכרה',
        short_name: 'אזכרה',
        description: 'הכנת חוברת לימוד לעילוי נשמת',
        theme_color: '#1a365d',
        background_color: '#f9f6f0',
        display: 'standalone',
        dir: 'rtl',
        lang: 'he',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/privacy/],
        // Keep the Hebrew fonts for offline use.
        runtimeCaching: [{
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'fonts', cacheableResponse: { statuses: [0, 200] } },
        }],
      }
    })
  ],
});