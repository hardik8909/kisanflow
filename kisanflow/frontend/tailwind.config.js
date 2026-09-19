/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Deep forest green — the KisanFlow brand spine (sidebar, headers, primary CTAs)
        forest: {
          50: '#eef4ef',
          100: '#d6e5db',
          200: '#aecbb8',
          300: '#7ea98f',
          400: '#4f8567',
          500: '#2f6a4a',
          600: '#1f5438',
          700: '#17422d',
          800: '#123422',
          900: '#0e2a1c',
          950: '#071810',
        },
        // Warm agricultural accent — wheat / ochre. Used sparingly for emphasis.
        wheat: {
          50: '#faf6ec',
          100: '#f2e7c9',
          200: '#e6cf94',
          300: '#d9b45f',
          400: '#cc9a38',
          500: '#b47f1f',
          600: '#95631a',
          700: '#744a19',
          800: '#5e3c19',
          900: '#503319',
        },
        // Warm paper background + neutral ink scale (slightly green-tinted grays)
        paper: '#f7f7f3',
        ink: {
          DEFAULT: '#1a221d',
          soft: '#3d463f',
          muted: '#6b736b',
          faint: '#98a09a',
        },
        line: {
          DEFAULT: '#e4e5de',
          strong: '#d3d5cb',
        },
        // Operational status colors
        status: {
          normal: '#2f6a4a',
          busy: '#b47f1f',
          high: '#b3401f',
          closed: '#6b736b',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        // Slightly tightened scale for a dense, institutional feel
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 34, 24, 0.04), 0 1px 3px rgba(16, 34, 24, 0.06)',
        panel: '0 4px 16px rgba(16, 34, 24, 0.08)',
        lift: '0 8px 28px rgba(16, 34, 24, 0.12)',
      },
      borderRadius: {
        card: '0.625rem',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.8)', opacity: '0.7' },
          '80%, 100%': { transform: 'scale(2.2)', opacity: '0' },
        },
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'count-flash': {
          '0%': { backgroundColor: 'rgba(47,106,74,0.18)' },
          '100%': { backgroundColor: 'transparent' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fade-in 0.28s ease-out both',
        'count-flash': 'count-flash 0.9s ease-out',
      },
    },
  },
  plugins: [],
};
