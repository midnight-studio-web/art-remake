import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (name) => fileURLToPath(new URL(name, import.meta.url));

// base: './'  — сайт работает из любой папки/подпути (GitHub Pages, Netlify, Vercel, свой хостинг).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        main: page('index.html'),
        about: page('about.html'),
        contacts: page('contacts.html'),
      },
    },
  },
});
