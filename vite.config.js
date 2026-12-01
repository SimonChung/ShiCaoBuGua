import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { recordsPlugin } from './server/recordsPlugin.js';
import { aiPlugin } from './server/aiPlugin.js';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    recordsPlugin(),
    aiPlugin(),
  ],
  server: {
    port: 5173,
    host: true,
  },
  test: {
    globals: true,
    environment: 'node',
  },
});
