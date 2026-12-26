import type { Config } from 'tailwindcss';

const rgb = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: rgb('--bg'),
        surface: rgb('--surface'),
        raised: rgb('--raised'),
        ink: rgb('--ink'),
        muted: rgb('--muted'),
        line: rgb('--line'),
        brand: rgb('--brand'),
        brandDeep: rgb('--brand-deep'),
        accent: rgb('--accent'),
        basil: rgb('--basil'),
        danger: rgb('--danger'),
      },
      fontFamily: {
        display: ['"Outfit Variable"', 'Outfit', 'Georgia', 'serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.75rem',
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgb(0 0 0 / 0.18), 0 2px 8px -4px rgb(0 0 0 / 0.12)',
        lift: '0 24px 60px -24px rgb(0 0 0 / 0.45)',
        glow: '0 0 0 1px rgb(var(--brand) / 0.35), 0 18px 50px -18px rgb(var(--brand) / 0.55)',
      },
      backgroundImage: {
        'grain': "radial-gradient(circle at 1px 1px, rgb(var(--ink) / 0.06) 1px, transparent 0)",
        'hero-glow':
          'radial-gradient(60% 60% at 50% 40%, rgb(var(--brand) / 0.25), transparent 70%)',
      },
      keyframes: {
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'float-slow': 'float-slow 7s ease-in-out infinite',
        shimmer: 'shimmer 1.8s linear infinite',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        'spin-slow': 'spin-slow 22s linear infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
