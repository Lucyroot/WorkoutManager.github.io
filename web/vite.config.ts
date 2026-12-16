import { defineConfig } from 'vite'

// Cache the bilingual catalog independently when the rest of the app changes.
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/src/movements.ts')) return 'exercises'
        },
      },
    },
  },
})
