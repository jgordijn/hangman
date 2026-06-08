import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The client is built to dist/client and served by the Node server in production.
// During development Vite proxies websocket + API traffic to the Node server.
export default defineConfig({
  plugins: [react()],
  root: '.',
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
});
