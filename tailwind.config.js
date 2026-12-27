/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Velvet display-tray green, paper white, hallmark gold used sparingly,
      // ink for text, ruby for destructive actions and errors.
      colors: {
        velvet: { DEFAULT: '#14382f', deep: '#0e2a23', soft: '#1f4a3f' },
        paper: '#fbfbf9',
        gold: { DEFAULT: '#b08a2e', light: '#d9b65c', wash: '#f6efdc' },
        ink: { DEFAULT: '#1e2522', soft: '#5b6560' },
        line: '#e2e0d8',
        ruby: { DEFAULT: '#9e2a35', wash: '#f8e9ea' },
        leaf: { DEFAULT: '#2f6b4a', wash: '#e6f1ea' },
        amber: { DEFAULT: '#8a5a12', wash: '#fbf0dc' },
      },
      fontFamily: {
        display: ['Marcellus', 'Georgia', 'serif'],
        sans: ['"Figtree Variable"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
