export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        studio: '0 24px 70px rgba(40, 37, 31, 0.13)',
      },
    },
  },
  plugins: [],
}
