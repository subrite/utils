import type { Config } from 'tailwindcss';

const config: Config = {
  theme: {
    extend: {},
  },
  content: ['./src/**/*.tsx'],
  plugins: [],
  corePlugins: {
    preflight: false,
  },
};

export default config;
