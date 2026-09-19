import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// The frontend talks to the backend through a relative `/api` path. In
// development Vite proxies `/api` to the backend so there are no CORS issues and
// the app runs from a single origin. The realtime stream is plain HTTP
// (Server-Sent Events at `/api/events`), so it rides the same proxy — no extra
// websocket configuration needed.
const BACKEND = process.env.VITE_BACKEND_ORIGIN || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      // `configure` disables buffering so SSE events arrive instantly.
      '/api': { target: BACKEND, changeOrigin: true },
    },
  },
  preview: {
    port: 5173,
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
    },
  },
});
