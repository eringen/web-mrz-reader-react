import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  test: { environment: 'jsdom', include: ['tests/**/*.test.tsx'] },
  build: mode === 'demo' ? { outDir: 'demo-dist' } : {
    copyPublicDir: false,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'WebMRZReact',
      formats: ['es'],
      fileName: 'web-mrz-reader-react',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', 'web-mrz-reader'],
      output: {
        banner: '"use client";',
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react/jsx-runtime': 'jsxRuntime',
          'web-mrz-reader': 'WebMRZ',
        },
      },
    },
  },
}));
