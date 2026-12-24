import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: env.VITE_BASE_PATH || './',
    plugins: [react(), tailwindcss()],
    build: {
      target: 'es2022',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            dexie: ['dexie', 'dexie-react-hooks'],
            markdown: ['react-markdown', 'remark-gfm', 'rehype-highlight', 'rehype-sanitize'],
          },
        },
      },
    },
  };
});
