import { defineConfig } from 'vite';

export default defineConfig({
  base: '/GUNAW/',
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
  },
});
