import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Standalone single-page app. The room experience lives in its own lazy-loaded
// chunk, so the entry page never downloads three.js.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
});
