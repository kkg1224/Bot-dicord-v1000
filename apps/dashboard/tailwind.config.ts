import type { Config } from 'tailwindcss';

/** إعدادات Tailwind: ألوان المنصّة والخطوط العربية. */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#5865f2',
          dark: '#4752c4',
        },
        surface: {
          DEFAULT: '#1e1f2b',
          muted: '#272a3a',
        },
      },
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Tahoma', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
