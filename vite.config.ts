import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA, type ManifestOptions} from 'vite-plugin-pwa';

const pwaManifest: Partial<ManifestOptions> = {
  id: '/',
  name: 'گاه‌شمار — پلنر هوشمند جلالی',
  short_name: 'گاه‌شمار',
  description:
    'تقویم و برنامه‌ریز هوشمند جلالی با معادل میلادی و قمری، مدیریت رویدادها و تسک‌ها، یادآور هوشمند و همگام‌سازی ابری آفلاین',
  theme_color: '#2563eb',
  background_color: '#f8fafc',
  display: 'standalone',
  orientation: 'any',
  dir: 'rtl',
  lang: 'fa',
  start_url: '/',
  scope: '/',
  categories: ['productivity', 'utilities'],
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
  ],
};

export default defineConfig(() => {
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: pwaManifest,
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        // vite-plugin-pwa's dev-sw script calls import.meta.hot.send(), which throws
        // when Vite HMR is disabled (DISABLE_HMR=true). Keep full SW in prod and HMR dev.
        devOptions: {
          enabled: !hmrDisabled,
          type: 'module',
        },
      }),
      // When HMR is disabled in dev, still serve the Web App Manifest cleanly without HMR WS calls.
      ...(hmrDisabled
        ? [
            {
              name: 'serve-pwa-manifest-without-hmr',
              apply: 'serve' as const,
              configureServer(server: {
                middlewares: {
                  use: (
                    route: string,
                    handler: (
                      req: unknown,
                      res: {
                        setHeader: (name: string, value: string) => void;
                        end: (body: string) => void;
                      },
                    ) => void,
                  ) => void;
                };
              }) {
                server.middlewares.use('/manifest.webmanifest', (_req, res) => {
                  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
                  res.end(JSON.stringify(pwaManifest, null, 2));
                });
              },
              transformIndexHtml(html: string) {
                if (html.includes('rel="manifest"')) return html;
                return html.replace(
                  '</head>',
                  '    <link rel="manifest" href="/manifest.webmanifest" />\n  </head>',
                );
              },
            },
          ]
        : []),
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
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: !hmrDisabled,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: hmrDisabled ? null : {},
    },
  };
});
