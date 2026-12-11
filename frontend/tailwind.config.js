/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          50: '#eef4ff',
          100: '#dbe6fe',
          600: '#1e3a6d',
          700: '#172e59',
          800: '#0f2347',
          900: '#0a1933',
        },
      },
    },
  },
  plugins: [],
};
