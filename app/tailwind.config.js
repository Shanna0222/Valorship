/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f8',
          100: '#d9e2f0',
          200: '#b3c5e0',
          300: '#84a1c9',
          400: '#5578ab',
          500: '#35598c',
          600: '#24436e',
          700: '#183154',
          800: '#10233e',
          900: '#0a1830',
          950: '#060f22',
        },
        royal: {
          500: '#3d4fb8',
          600: '#2f3f9e',
          700: '#26337f',
          800: '#1d2866',
          900: '#151e4d',
        },
        gold: {
          50: '#fbf6e9',
          100: '#f6ead0',
          200: '#ecd39c',
          300: '#e0b968',
          400: '#d3a13d',
          500: '#c58d22',
          600: '#a8741a',
          700: '#855a17',
          800: '#654411',
          900: '#46300c',
        },
        cream: {
          50: '#fdfbf6',
          100: '#faf6ec',
          200: '#f3ecdb',
        },
      },
      fontFamily: {
        sans: [
          '"Public Sans"',
          'ui-sans-system',
          'system-ui',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        display: ['Fraunces', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        serif: ['Fraunces', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(10, 24, 48, 0.05), 0 8px 24px -12px rgba(10, 24, 48, 0.18)',
        lift: '0 2px 4px rgba(10, 24, 48, 0.06), 0 20px 40px -16px rgba(10, 24, 48, 0.28)',
        gold: '0 10px 24px -10px rgba(197, 141, 34, 0.65)',
        inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.55)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'soft-pulse': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.75', transform: 'scale(0.96)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'soft-pulse': 'soft-pulse 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
