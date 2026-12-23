import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import { compression } from 'vite-plugin-compression2';
import { VitePWA } from 'vite-plugin-pwa';

const demoBase = '/calendar-notes-web/';

export default defineConfig(({ mode }) => {
  const base = mode === 'demo' ? demoBase : '/';
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      compression({ algorithms: ['brotliCompress', 'gzip'] }),
      VitePWA({
        registerType: 'prompt',
        // Reason: the content security policy refuses an inline script, so the app registers the worker from its own code.
        injectRegister: false,
        manifest: false,
        workbox: {
          globPatterns: ['**/*.{js,css,html}'],
          // Reason: every view's address opens the page, as nginx does, so a view link works offline too.
          navigateFallback: `${base}index.html`,
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    test: {
      environment: 'jsdom',
      setupFiles: ['src/test-setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'scripts/tests/**/*.test.{js,ts}'],
      coverage: {
        provider: 'v8',
        reporter: ['text'],
        include: ['src/**/*.{ts,tsx}'],
      },
    },
  };
});
