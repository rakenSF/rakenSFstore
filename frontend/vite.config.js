import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
    },
    // En Windows (XAMPP) el vigilante de archivos a veces no detecta cambios y sirve versiones viejas:
    // el sondeo revisa los archivos periódicamente y lo evita.
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
})
