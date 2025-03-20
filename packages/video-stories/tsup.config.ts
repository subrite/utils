import { defineConfig, Options } from 'tsup';

export default defineConfig([
  {
    splitting: false,
    sourcemap: true,
    clean: false,
    treeshake: false,
    dts: true,
    format: ['esm', 'cjs'],
    external: ['react', 'next', 'react-dom'],
    entry: {
      index: 'src/index.tsx',
    },
    loader: {
      '.css': 'local-css',
    },
    outDir: 'dist',
    esbuildOptions: (options) => {
      options.jsx = 'automatic';
    },
  },
]);
