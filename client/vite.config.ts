import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const clientDir = fileURLToPath(new URL('.', import.meta.url));
const devServerTarget = process.env.SERVER_URL ?? 'http://localhost:3000';

export default defineConfig({
  root: clientDir,
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: devServerTarget, changeOrigin: true },
      '/ws': { target: devServerTarget, ws: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
