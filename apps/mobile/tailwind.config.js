/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
    '../../packages/ui/src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Official Toriapp brand palette (from assets/Color_code.JPG)
        primary: '#00C896',   // Tori Green
        bg: '#0D0D0D',        // Midnight
        surface: '#1A1A1A',
        surface2: '#252525',
        separator: '#2A2A2A',
        muted: '#9B9B9B',
        dim: '#555555',
        danger: '#FF4B4B',
        warning: '#FFB74D',
      },
      fontFamily: {
        syne: ['Syne_700Bold'],
        sans: ['DMSans_400Regular'],
        'sans-medium': ['DMSans_500Medium'],
        'sans-semibold': ['DMSans_600SemiBold'],
      },
      borderRadius: {
        card: '16px',
        bubble: '18px',
      },
    },
  },
  plugins: [],
};
