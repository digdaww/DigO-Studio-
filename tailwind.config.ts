/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        digo: {
          cream: '#FAF6EE',
          panel: '#FFFDF8',
          sand: '#EFE6D5',
          apricot: '#E87A4A',
          apricotDark: '#CC6336',
          cocoa: '#2D2520',
          sage: '#5E8C6A',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
