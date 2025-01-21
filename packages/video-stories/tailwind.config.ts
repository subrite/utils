import type { Config } from 'tailwindcss';

const config: Config = {
  theme: {
    extend: {
      screens: {
        xs: '400px',
      },
    },
  },
  content: ['./src/**/*.tsx'],
  plugins: [],
  corePlugins: {
    preflight: false,
  },
};

export default config;
