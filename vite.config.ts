import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './src/manifest.json';

export default defineConfig({
  plugins: [crx({ manifest })],
  build: {
    // Evita el IIFE de modulepreload al inicio del popup (fetch / chrome-extension).
    modulePreload: { polyfill: false },
  },
});
