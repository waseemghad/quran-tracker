import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Cloudflare builds every branch. Any branch but main is a preview with its
// own separate data, so it gets its own name: that way the test app on the
// Home Screen is never mistaken for the real one.
const branch = process.env.CF_PAGES_BRANCH;
const isTestApp = Boolean(branch) && branch !== 'main';
const appName = isTestApp ? 'Quran Tracker (test)' : 'Quran Tracker';
process.env.VITE_APP_NAME = appName; // index.html reads it as %VITE_APP_NAME%
process.env.VITE_IS_TEST_APP = isTestApp ? 'yes' : 'no'; // src/config.ts gives its files their own name

export default defineConfig({
  plugins: [
    react(),
    // Makes the app installable and lets it work offline: a service worker
    // keeps a copy of every file, and updates itself when a new version is deployed.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: appName,
        short_name: appName,
        description: 'Track Quran memorisation and revision.',
        theme_color: '#2f6f5e',
        background_color: '#f6f4ef',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png}'],
        // Syncing must always reach the real server, never the offline copy.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
