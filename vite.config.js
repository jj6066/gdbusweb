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
    host: '127.0.0.1',
    port: 5173,
    watch: {ignored:['**/.venv-ai/**','**/.ai-cache/**','**/knowledges/**','**/knowledge_upload_staging/**','**/logs/**','**/*.db','**/*.db-journal']},
    proxy: { '/api': 'http://127.0.0.1:5171', '/gdbus/api': {target:'http://127.0.0.1:5175',timeout:660000,proxyTimeout:660000} },
    // Permit the Compose service name used by the isolated OpenClaw browser.
    allowedHosts: ['gdbus-web']
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
});
