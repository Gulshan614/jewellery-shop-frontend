/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Showroom palette after a classic Indian jewellery-store look: warm cream ground,
      // rich maroon as the brand colour, thin gold detailing.
      colors: {
        maroon: { DEFAULT: '#832729', deep: '#5a1719', soft: '#9b3a3c', wash: '#f9eeeb' },
        onyx: '#2b1112',
        gold: { DEFAULT: '#a87c22', light: '#e3c26f', bright: '#d4af37', wash: '#f8eed9' },
        paper: '#fdf8f3',
        ink: { DEFAULT: '#2a1a1f', soft: '#6f6064' },
        line: '#eee2d4',
        ruby: { DEFAULT: '#c0392b', wash: '#fbeae8' },
        leaf: { DEFAULT: '#2e7d4f', wash: '#e7f3ec' },
        amber: { DEFAULT: '#9a6a12', wash: '#fbf1dd' },
      },
      fontFamily: {
        brand: ['Cinzel', 'Georgia', 'serif'],
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Jost Variable"', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gold-sheen': 'linear-gradient(135deg, #f3dc94 0%, #d4af37 45%, #a87c22 100%)',
        'maroon-velvet': 'radial-gradient(130% 160% at 0% 0%, #a1403f 0%, #832729 40%, #5a1719 100%)',
        'onyx-velvet': 'linear-gradient(180deg, #832729 0%, #5a1719 100%)',
      },
      boxShadow: {
        card: '0 1px 2px rgba(90,23,25,0.04), 0 8px 24px -12px rgba(90,23,25,0.12)',
        lift: '0 2px 4px rgba(90,23,25,0.06), 0 18px 40px -16px rgba(90,23,25,0.28)',
      },
    },
  },
  plugins: [],
}
