import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/Puzzle-Tetris/' : '/',
  plugins: [react()],
  build: {
    target: 'esnext',
  },
}));
