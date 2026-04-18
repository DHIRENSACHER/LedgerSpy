/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg-base': '#E0E5EC',
        'shadow-light': '#fdffff',
        'shadow-dark': '#c3c8cf',
        'ledger-teal': '#14b8a6',
        'ledger-amber': '#f59e0b',
        'ledger-crimson': '#dc2626',
        'ledger-slate': '#1e293b',
        'ledger-green': '#22c55e',
      },
      fontFamily: {
        'heading': ['"Playfair Display"', 'Georgia', 'serif'],
        'data': ['Inter', 'system-ui', 'sans-serif'],
        'mono': ['"Courier New"', 'Courier', 'monospace'],
      },
      boxShadow: {
        'neumorphic': '6px 6px 12px #c3c8cf, -6px -6px 12px #fdffff',
        'neumorphic-sm': '4px 4px 8px #c3c8cf, -4px -4px 8px #fdffff',
        'neumorphic-inset': 'inset 4px 4px 8px #c3c8cf, inset -4px -4px 8px #fdffff',
        'neumorphic-inset-sm': 'inset 2px 2px 5px #c3c8cf, inset -2px -2px 5px #fdffff',
      },
    },
  },
  plugins: [],
};
