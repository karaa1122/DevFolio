import type { Config } from 'tailwindcss';

// The resume editor was written for a dark screen with Tailwind's own colours
// (slate-900 panels, slate-100 text, violet accents). These ramps run the other
// way round, so the same classes give the light brand look.
const INK = '#12161b';
const ACCENT = '#d1006a';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-archivo)', 'Arial Narrow', 'Arial', 'sans-serif'],
        sans: ['var(--font-archivo)', 'Arial', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: 'rgb(var(--ink) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          2: 'rgb(var(--surface-2) / <alpha-value>)',
          3: 'rgb(var(--surface-3) / <alpha-value>)',
        },
        line: 'rgb(var(--line))',
        content: {
          DEFAULT: 'rgb(var(--text) / <alpha-value>)',
          muted: 'rgb(var(--text-muted) / <alpha-value>)',
          faint: 'rgb(var(--text-faint) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          2: 'rgb(var(--accent-2) / <alpha-value>)',
          3: 'rgb(var(--accent-3) / <alpha-value>)',
        },
        slate: {
          50: INK, 100: INK, 200: '#1f252c', 300: '#3a424c', 400: '#505862', 500: '#606872',
          600: '#6b737d', 700: '#c6ccd2', 800: '#e2e6ea', 900: '#ffffff', 950: '#eef0f2',
        },
        violet: {
          50: '#8f0049', 100: '#8f0049', 200: '#a30054', 300: '#b8005e', 400: ACCENT, 500: ACCENT,
          600: ACCENT, 950: '#fbe6f0',
        },
        red: { 200: '#9c1c15', 300: '#b3261e', 400: '#b3261e', 500: '#d92d20', 950: '#fde8e6' },
        emerald: { 200: '#0a5c37', 300: '#0b6b3f', 400: '#0b6b3f', 500: '#12855a', 950: '#e2f4ea' },
        green: { 300: '#0b6b3f', 400: '#0b6b3f', 500: '#12855a', 950: '#e2f4ea' },
        amber: { 200: '#7a4a00', 300: '#8a5300', 400: '#8a5300', 500: '#b87000', 950: '#fdf0d6' },
      },
      borderRadius: {
        DEFAULT: 'var(--radius)', md: '2px', lg: '2px', xl: '3px', '2xl': '3px', '3xl': '3px',
      },
    },
  },
  plugins: [],
};

export default config;
