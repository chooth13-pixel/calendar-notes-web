import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import { compression } from 'vite-plugin-compression2';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Reason: a ready-made .br and .gz copy of each text file, at the highest level, lets the server send files instead of compressing on every request.
  plugins: [
    react(),
    tailwindcss(),
    compression({ algorithms: ['brotliCompress', 'gzip'] }),
    // Reason: keeping the app's own files in the browser lets the app open while the web server is off. A new version waits until the user chooses to reload, so nothing changes mid-edit.
    VitePWA({
      registerType: 'prompt',
      // Reason: the content security policy refuses an inline script, so the app registers the worker from its own code.
      injectRegister: false,
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html}'],
        // Reason: every view's address opens the page, as nginx does, so a view link works offline too.
        navigateFallback: '/index.html',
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
});
