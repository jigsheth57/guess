import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Build output goes to ../dist, which server.py serves.
// `npm run dev` proxies the API and images to a running `python3 server.py`.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: { index: resolve(__dirname, 'index.html'), host: resolve(__dirname, 'host.html') },
    },
  },
  server: {
    proxy: { '/api': 'http://localhost:8000', '/images': 'http://localhost:8000' },
  },
});
