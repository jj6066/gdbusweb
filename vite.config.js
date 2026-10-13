import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  logLevel: 'error', // Suppress warnings, only show errors
  plugins: [
    react(),
  ],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:5171' },
    // Permit the Compose service name used by the isolated OpenClaw browser.
    allowedHosts: ['gdbus-web']
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
});
