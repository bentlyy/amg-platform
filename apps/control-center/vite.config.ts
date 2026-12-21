import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: '/ui/',
  publicDir: false,
  esbuild: { jsx: 'automatic', jsxImportSource: 'react' },
  build: {
    outDir: 'public/ui',
    emptyOutDir: true,
    assetsDir: 'assets',
    rollupOptions: { input: fileURLToPath(new URL('index.html', import.meta.url)) },
  },
  server: {
    host: '127.0.0.1',
    port: 5174,
    proxy: {
      '/api': 'http://127.0.0.1:3110',
      '/auth': 'http://127.0.0.1:3110',
      '/assets': 'http://127.0.0.1:3110',
    },
  },
});
