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
        },
      },
      fontFamily: {
        sans: ['ui-sans-system', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        serif: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
};
