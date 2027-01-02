import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

function preloadLighthouseChunks() {
  return {
    name: 'preload-lighthouse-chunks',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        if (!ctx.bundle) return
        const chunks = Object.values(ctx.bundle).filter(
          (item) => item.type === 'chunk' && (item.name === 'scene' || item.name === 'three')
        )
        return chunks.map((chunk) => ({
          tag: 'link',
          attrs: { rel: 'modulepreload', crossorigin: true, href: `./${chunk.fileName}` },
          injectTo: 'head',
        }))
      },
    },
  }
}

export default defineConfig({
  plugins: [vue(), preloadLighthouseChunks()],
  base: './',
  css: {
    transformer: 'lightningcss',
  },
  define: {
    __VUE_OPTIONS_API__: false,
  },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ },
          ],
        },
      },
    },
  },
})
