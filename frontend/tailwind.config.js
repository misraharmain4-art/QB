/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // QuickBasket brand palette
        primary:    { DEFAULT: '#168A50', dark: '#105C39', light: '#1EA85F' },
        mint:       { DEFAULT: '#E8F7EF', dark: '#C8EDD8' },
        background: '#F7F9F7',
        surface:    '#FFFFFF',
        text:       { DEFAULT: '#202B25', muted: '#6B7C74', light: '#9BB0A6' },
        accent:     { yellow: '#FFC857', red: '#E63946', blue: '#457B9D' },
        border:     '#DDE8E2',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        xl:  '1rem',
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        card:  '0 2px 12px 0 rgba(22,138,80,0.08)',
        hover: '0 8px 24px 0 rgba(22,138,80,0.14)',
        modal: '0 20px 60px 0 rgba(0,0,0,0.15)',
      },
      animation: {
        'fade-in':    'fadeIn 0.3s ease-in-out',
        'slide-up':   'slideUp 0.3s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn:    { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        slideUp:   { '0%': { transform: 'translateY(16px)', opacity: 0 }, '100%': { transform: 'translateY(0)', opacity: 1 } },
        pulseSoft: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.6 } },
      },
    },
  },
  plugins: [],
};
