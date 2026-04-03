import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'WebMRZReact',
      formats: ['es'],
      fileName: 'web-mrz-reader-react',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', 'web-mrz-reader'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react/jsx-runtime': 'jsxRuntime',
          'web-mrz-reader': 'WebMRZ',
        },
      },
    },
  },
});
