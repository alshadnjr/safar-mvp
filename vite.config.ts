import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // WEB_PORT lets the starter pick a free address when another app already uses 5173.
  server: { port: Number(process.env.WEB_PORT ?? 5173), strictPort: process.env.WEB_PORT !== undefined, proxy: { '/api': `http://localhost:${process.env.PORT ?? 3005}` } },
  build: { target: 'es2022' },
});
