import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command }) => ({
  // Use /rubik/ for GitHub Pages production build, / for local dev
  base: command === 'build' ? '/rubik/' : '/',
  build: {
    target: 'es2020',
  },
  plugins: [react(), tailwindcss()],
}));
