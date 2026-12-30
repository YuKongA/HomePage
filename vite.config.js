import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  base: './',
  css: {
    transformer: 'lightningcss',
  },
  define: {
    __VUE_OPTIONS_API__: false,
  },
  build: {
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ },
            { name: 'miuix', test: /[\\/]node_modules[\\/](miuix-vue|motion-v)[\\/]/ },
          ],
        },
      },
    },
  },
})
