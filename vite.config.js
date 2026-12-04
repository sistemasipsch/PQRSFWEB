import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
        // En desarrollo el navegador habla solo con Vite (mismo origen). Sin quitar "Origin", el backend
        // aplica CORS con los dominios de producción de CORS_ORIGINS y rechaza localhost:5173
        // (con archivos grandes, el navegador lo ve como ERR_CONNECTION_ABORTED).
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'));
        }
      }
    }
  }
});
