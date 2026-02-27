/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: {
          primary: '#050505',
          secondary: '#0a0a0a',
          tertiary: '#171717',
        },
        accent: {
          primary: '#ef4444',
          'primary-hover': '#dc2626',
          secondary: '#eab308',
          success: '#22c55e',
        },
        border: {
          DEFAULT: '#27272a',
          active: '#52525b',
          focus: '#ef4444',
        }
      },
      fontFamily: {
        heading: ['Barlow Condensed', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
