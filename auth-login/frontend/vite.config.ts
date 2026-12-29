/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { brand } from './src/shared/content/brand.ts';
import { texts } from './src/shared/content/texts.ts';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** Fills the placeholders of index.html with the content files. */
const content = (): Plugin => ({
  name: 'app-content',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace('%APP_LANG%', () => escapeHtml(texts.lang)).replace('%APP_TITLE%', () => escapeHtml(brand.title)),
  },
});

/**
 * Sonner adds its stylesheet with a <style> at runtime, which the CSP of server.mjs blocks: the build takes that call
 * out, and index.css imports the same sheet as a file. It stops the build if Sonner no longer does it that way.
 */
const noInjectedStyles = (): Plugin => {
  let removed = false;
  return {
    name: 'sonner-no-injected-styles',
    apply: 'build',
    transform(code, id) {
      if (!id.endsWith('/sonner/dist/index.mjs')) return;
      const stripped = code.replace(/^__insertCSS\(.*$/m, '');
      removed = stripped !== code;
      return { code: stripped, map: null };
    },
    buildEnd(error) {
      if (!error && !removed) this.error('Sonner no longer injects its styles as expected: check it against the CSP');
    },
  };
};

export default defineConfig(({ mode }) => {
  // The single .env of the component lives in the workspace root (auth-login/)
  const env = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '');
  const apiTarget = process.env.API_PROXY_TARGET || env.API_PROXY_TARGET || 'http://localhost:3000';

  return {
    // "mock" mode (npm run dev:mock) answers /api in the browser, without a backend
    plugins: [content(), noInjectedStyles(), react(), tailwindcss(), ...(mode === 'mock' ? [msw()] : [])],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // "virtual:msw" only exists in mock mode (it comes from the msw plugin). Elsewhere the dependency scan
    // must skip it: otherwise it fails, skips pre-bundling and the page reloads on first use
    optimizeDeps: mode === 'mock' ? { include: ['msw/browser'] } : { exclude: ['virtual:msw'] },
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
