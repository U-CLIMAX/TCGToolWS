import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'

import { defineConfig } from 'vite'
import VueRouter from 'vue-router/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { visualizer } from 'rollup-plugin-visualizer'
import { cloudflare } from '@cloudflare/vite-plugin'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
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

// https://vite.dev/config/
export default defineConfig({
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    allowedHosts: true,
    cors: true,
    watch: {
      ignored: ['**/src-tauri/**'],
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
      dts: 'src/types/route-map.d.ts',
    }),
    vue(),
    vuetify({
      styles: {
        configFile: 'src/assets/styles/libs/_vuetify.scss',
      },
    }),
    vueDevTools(),
    lqip(),
    svgLoader({
      svgoConfig: {
        multipass: true,
      },
    }),
    visualizer({
      filename: './dist/stats.html',
    }),
    cloudflare(),
    VitePWA({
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
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
    }),
    Components({
      dts: 'src/types/components.d.ts',
      extensions: ['vue', 'js'],
      include: [/\.vue$/, /\.vue\?vue/, /\.vue\.[tj]sx?\?vue/, /\.js$/],
    }),
  ],
  optimizeDeps: {
    exclude: ['brotli-wasm'],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/[name].[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash].[ext]',
      },
    },
  },
  build: {
    assetsInlineLimit: (filePath) => (/\.(woff2|json)$/i.test(filePath) ? false : undefined),
    cssMinify: 'esbuild',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
    rolldownOptions: {
      transform: {
        define: {
          'import.meta.url': '__import_meta_url__',
          'import.meta.dirname': '__import_meta_dirname__',
          'import.meta.filename': '__import_meta_filename__',
        },
      },
      output: {
        intro:
          "var __import_meta_url__ = (typeof self !== 'undefined' && self.location ? self.location.href : 'http://localhost/');" +
          "var __import_meta_dirname__ = __import_meta_url__.replace(/\\/[^\\/]*$/, '');" +
          "var __import_meta_filename__ = __import_meta_url__.split('/').pop();",
        entryFileNames: 'assets/[name].[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash].[ext]',
        codeSplitting: {
          groups: [
            { name: 'ui', test: /\/vuetify\//, priority: 20 },
            { name: 'vendor', test: /\/vue(?:-router)?\//, priority: 10 },
          ],
        },
      },
    },
  },
})
