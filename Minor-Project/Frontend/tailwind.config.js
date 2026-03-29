/** @type {import('tailwindcss').Config} */
export default {
   content: [
    './index.html',
    './*.{js,jsx,ts,tsx}',      // include root .jsx files
    './src/**/*.{js,ts,jsx,tsx}' // optional if you add src folder later
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
        display: ['Cormorant Garamond', 'serif'],
      },
      colors: {
        stone: {
          50:  '#fafaf9', 100: '#f5f5f4', 200: '#e7e5e4',
          300: '#d6d3d1', 400: '#a8a29e', 500: '#78716c',
          600: '#57534e', 700: '#44403c', 800: '#292524', 900: '#1c1917',
        },
        accent: {
          warm: '#c9b49a', sage: '#9aab9e', clay: '#c4846a', mist: '#a8b8c4',
        },
      },
      keyframes: {
        fadeSlideUp: {
          '0%':   { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition:  '200% center' },
        },
        progress: {
          '0%':   { width: '0%' },
          '100%': { width: '85%' },
        },
        pulse: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.35' },
        },
        spinCW:  { to: { transform: 'rotate(360deg)' } },
        spinCCW: { to: { transform: 'rotate(-360deg)' } },
      },
      animation: {
        'fade-up':    'fadeSlideUp 0.45s cubic-bezier(0.16,1,0.3,1) both',
        'shimmer':    'shimmer 1.8s linear infinite',
        'progress':   'progress 2.5s cubic-bezier(0.16,1,0.3,1) forwards',
        'pulse-slow': 'pulse 2s ease-in-out infinite',
        'spin-cw':    'spinCW  1s linear infinite',
        'spin-ccw':   'spinCCW 1.5s linear infinite',
      },
    },
  },
  plugins: [],
}
