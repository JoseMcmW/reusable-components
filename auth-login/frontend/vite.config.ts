/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // The single .env of the component lives in the workspace root (auth-login/)
  const env = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '');
  const apiTarget = process.env.API_PROXY_TARGET || env.API_PROXY_TARGET || 'http://localhost:3000';

  return {
    // "mock" mode (npm run dev:mock) answers /api in the browser, without a backend
    plugins: [react(), tailwindcss(), ...(mode === 'mock' ? [msw()] : [])],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      // Same origin as the API: first-party cookies and no CORS. The Origin header is kept.
      proxy: { '/api': { target: apiTarget } },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // Pages are lazy loaded: the first import of each one is transformed on demand
      testTimeout: 15_000,
    },
  };
});
