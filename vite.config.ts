import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

import { storePages } from './scripts/storePages.ts';
export default defineConfig(async ({command}) => {
  const basePath = process.env.VITE_BASE_PATH || '/';
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;

  return {
    base: normalizedBase,
    plugins: [
      command==='build' && await storePages(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'icon.svg',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: normalizedBase,
          name: 'Bikram PDF — Digital Bookstore',
          short_name: 'Bikram PDF',
          description:
            'Digital PDF bookstore for Govt Exams, Banking CSP, and Online Portal checklists with offline browsing & wishlist access.',
          theme_color: '#12392f',
          background_color: '#F8FAFC',
          display: 'standalone',
          start_url: normalizedBase,
          scope: normalizedBase,
          icons: [
            {
              src: `${normalizedBase}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${normalizedBase}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${normalizedBase}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,mjs}'],
          // Cache optional PDF engines and owner tools only after first use.
          globIgnores: ['**/book-*.html','**/offer-*.html','**/tool-*.html','**/service-*.html','**/pdf.worker*.mjs', '**/OwnerManagerPanel-*.js', '**/pdf-*.js'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/\/(?:book|offer|tool|service|exam)-[^/]+\.html(?:[?#]|$)/,/\/(?:offers|wbpsc-clerkship|frame-studio|visitor-counter)\.html(?:[?#]|$)/, /^\/api\//, /^\/__\//],
          runtimeCaching: [
            {
              urlPattern: ({url, sameOrigin}) => sameOrigin && /\/assets\/(pdf\.worker|OwnerManagerPanel-|pdf-).+\.(mjs|js)$/.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName:'store-optional-modules', expiration:{maxEntries:12, maxAgeSeconds:2592000} },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url }: { url: URL }) =>
                !url.pathname.includes('private_pdfs') &&
                /\.(?:png|jpg|jpeg|webp|gif|avif|pdf)$/i.test(url.pathname),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'bookstore-media-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rolldownOptions: {
        input: [
          path.resolve(import.meta.dirname, 'index.html'),
          path.resolve(import.meta.dirname, 'pmjay-card-printer.html'),
          path.resolve(import.meta.dirname, 'offers.html'),
          path.resolve(import.meta.dirname, 'wbpsc-clerkship.html'),
          path.resolve(import.meta.dirname, "frame-studio.html"),
        ],
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      forwardConsole: false,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
