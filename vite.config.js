import { fileURLToPath, URL } from 'node:url'
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { defineConfig } from 'vite'
import VueRouter from 'vue-router/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { visualizer } from 'rollup-plugin-visualizer'
import { cloudflare } from '@cloudflare/vite-plugin'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import svgLoader from 'vite-svg-loader'
import lqip from 'vite-plugin-lqip'
import UnoCSS from 'unocss/vite'
import Components from 'unplugin-vue-components/vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

const htmlInjectUmami = () => {
  let env = {}
  return {
    name: 'html-inject-umami',
    apply: 'build',
    configResolved(config) {
      env = config.env
    },
    transformIndexHtml() {
      const scriptUrl = env.VITE_UMAMI_SCRIPT_URL
      const websiteId = env.VITE_UMAMI_ID
      if (!scriptUrl || !websiteId) return []
      return [
        {
          tag: 'script',
          attrs: {
            'defer': true,
            'src': scriptUrl,
            'data-website-id': websiteId,
            'data-performance': 'true',
          },
          injectTo: 'head',
        },
      ]
    },
  }
}

const TAURI_SINGLE_FONT_REGEX =
  /^(?:@\/assets\/styles\/|\.\/)fonts\/(ChillRoundGothic_(?:Light|Regular|Medium|Bold|Heavy)|LXGWWenKaiLite)\/fonts\.css$/

const TAURI_PRUNE_PATHS = [
  '_headers',
  'og-image.png',
  'sitemap.xml',
  'robots.txt',
  'GfVpqguCvD.txt',
  'uclimax.ico',
  'icons/icon-512x512.png',
  'icons/apple-touch-icon.png',
  'card-data',
  'vision',
  'series-icons',
  'card-data-manifest.json',
  'data-manifest.json',
]

const TAURI_PRUNE_FILE_REGEX =
  /^(?:card-db-manifest-.+\.json|.+_vision_manifest\.json|maps-bundle\..+\.json|image-revisions\..+\.json|(?:ws|wsr|wsc)_(?:cards_db|index_).+\.bin)$/

const pruneTauriDist = () => {
  let outDir = 'dist/client'
  return {
    name: 'prune-tauri-dist',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      for (const rel of TAURI_PRUNE_PATHS) {
        rmSync(join(outDir, rel), { recursive: true, force: true })
      }
      for (const entry of readdirSync(outDir)) {
        if (TAURI_PRUNE_FILE_REGEX.test(entry)) {
          rmSync(join(outDir, entry), { force: true })
        }
      }
    },
  }
}

const IMMUTABLE_CACHE_PLUGIN = {
  cacheWillUpdate: async ({ response }) => {
    if (!response || response.status !== 200 || response.type === 'opaque') return null
    const cc = (response.headers.get('cache-control') || '').toLowerCase()
    if (
      !cc.includes('immutable') ||
      cc.includes('no-store') ||
      cc.includes('no-cache') ||
      cc.includes('private')
    ) {
      return null
    }
    return response
  },
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isTauriBuild = mode === 'tauri'

  return {
    clearScreen: false,
    server: {
      port: 5173,
      strictPort: true,
      host: true,
      allowedHosts: true,
      cors: true,
      watch: {
        ignored: ['**/src-tauri/**', '**/data/**', '**/.cache/**'],
      },
    },
    envPrefix: ['VITE_', 'TAURI_ENV_*'],
    preview: {
      cors: true,
    },
    plugins: [
      {
        name: 'html-transform-version',
        transformIndexHtml(html) {
          return html.replace(/%APP_VERSION%/g, pkg.version)
        },
      },
      htmlInjectUmami(),
      UnoCSS(),
      VueRouter({
        routesFolder: 'src/pages',
        dts: isTauriBuild ? false : 'src/types/route-map.d.ts',
        exclude: isTauriBuild ? ['**/open-api/**'] : [],
      }),
      vue(),
      vueDevTools(),
      lqip(),
      svgLoader({
        svgoConfig: {
          multipass: true,
        },
      }),
      !isTauriBuild &&
        visualizer({
          filename: './dist/stats.html',
        }),
      !isTauriBuild && cloudflare(),
      VitePWA({
        disable: isTauriBuild,
        manifest: {
          id: '/home',
          name: 'U-CLIMAX',
          short_name: 'U-CLIMAX',
          lang: 'zh-Hans',
          description:
            'U-CLIMAX 专为 Weiβ Schwarz (WS/WSC/WSR) 玩家打造，提供快速卡表查询、效果过滤、卡组构筑与分享体验。',
          start_url: '/home',
          scope: '/',
          display: 'standalone',
          background_color: '#f7f7f8',
          theme_color: '#171a1d',
          icons: [
            {
              src: '/icons/icon-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          globPatterns: [],
          navigateFallback: null,
          skipWaiting: true,
          clientsClaim: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/img\.uclimax\.(?:top|cn)\//,
              handler: 'CacheFirst',
              options: {
                cacheName: 'card-images-immutable',
                fetchOptions: {
                  mode: 'cors',
                  credentials: 'omit',
                },
                matchOptions: {
                  ignoreVary: true,
                },
                expiration: {
                  maxEntries: 3500,
                  maxAgeSeconds: 90 * 24 * 60 * 60,
                  matchOptions: {
                    ignoreVary: true,
                  },
                  purgeOnQuotaError: true,
                },
                plugins: [IMMUTABLE_CACHE_PLUGIN],
              },
            },
            {
              urlPattern: ({ sameOrigin, request, url }) => {
                if (!sameOrigin || request.mode === 'navigate') return false
                const { pathname } = url
                if (pathname.startsWith('/api/')) return pathname.startsWith('/api/releases/image/')
                return (
                  !pathname.startsWith('/vision/') &&
                  !pathname.startsWith('/series-icons/blur/') &&
                  !pathname.includes('manifest') &&
                  !pathname.endsWith('.onnx') &&
                  !(pathname.startsWith('/assets/ort-wasm-') && pathname.endsWith('.gz'))
                )
              },
              handler: 'CacheFirst',
              options: {
                cacheName: 'site-immutable-assets',
                expiration: {
                  maxEntries: 1500,
                  maxAgeSeconds: 60 * 24 * 60 * 60,
                  purgeOnQuotaError: true,
                },
                plugins: [IMMUTABLE_CACHE_PLUGIN],
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      isTauriBuild && pruneTauriDist(),
      Components({
        dts: 'src/types/components.d.ts',
        extensions: ['vue', 'js'],
        include: [/\.vue$/, /\.vue\?vue/, /\.vue\.[tj]sx?\?vue/, /\.js$/],
      }),
    ].filter(Boolean),
    optimizeDeps: {
      exclude: ['brotli-wasm'],
    },
    resolve: {
      alias: [
        ...(isTauriBuild
          ? [
              {
                find: TAURI_SINGLE_FONT_REGEX,
                replacement: `${fileURLToPath(new URL('./.cache/fonts-tauri', import.meta.url)).replace(/\\/g, '/')}/$1/fonts.css`,
              },
            ]
          : []),
        {
          find: '@',
          replacement: fileURLToPath(new URL('./src', import.meta.url)),
        },
      ],
    },
    worker: {
      format: 'es',
      rolldownOptions: {
        output: {
          entryFileNames: 'assets/[name].[hash].js',
          chunkFileNames: 'assets/[name].[hash].js',
          assetFileNames: 'assets/[name].[hash].[ext]',
        },
      },
    },
    build: {
      ...(isTauriBuild ? { outDir: 'dist/client' } : {}),
      assetsInlineLimit: (filePath) => (/\.(woff2|json)$/i.test(filePath) ? false : undefined),
      cssMinify: 'esbuild',
      minify: 'oxc',
      rolldownOptions: {
        output: {
          minify: {
            compress: {
              dropConsole: true,
              dropDebugger: true,
            },
          },
          entryFileNames: 'assets/[name].[hash].js',
          chunkFileNames: 'assets/[name].[hash].js',
          assetFileNames: 'assets/[name].[hash].[ext]',
          codeSplitting: {
            groups: [
              { name: 'vendor', test: /\/(?:@vue|vue|vue-router|pinia|@unhead)\//, priority: 20 },
            ],
          },
        },
      },
    },
  }
})
