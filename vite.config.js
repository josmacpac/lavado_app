import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    strictPort: true,
    // En desarrollo el frontend pide /api/lavado en vez de :5000 directo:
    // Vite lo reenvía al backend y no hay CORS de por medio.
    proxy: {
      '/api/lavado': 'http://localhost:5000',
    },
  },
  preview: {
    proxy: {
      '/api/lavado': 'http://localhost:5000',
    },
  },
})
