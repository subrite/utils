import { defineConfig, Options } from 'tsup';

const cfg: Options = {
  splitting: false,
  sourcemap: true,
  clean: false,
  treeshake: false,
  dts: true,
  format: ['esm', 'cjs'],
};

export default defineConfig([
  {
    ...cfg,
    external: ['react', 'next', 'next-auth', 'react-dom'],
    entry: {
      index: 'src/index.tsx',
    },
    outDir: 'dist',
    esbuildOptions: (options) => {
      options.jsx = 'automatic';
    },
  },
]);
