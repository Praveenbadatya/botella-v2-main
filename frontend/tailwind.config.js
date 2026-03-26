module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        gray: {
          950: '#020617',
          900: '#0f172a',
          800: '#1e293b',
          750: '#243044',
          700: '#334155',
          600: '#475569',
          500: '#64748b',
          400: '#94a3b8',
          300: '#cbd5e1',
          200: '#e2e8f0',
          100: '#f1f5f9',
          50: '#f8fafc',
        },
        slate: {
          950: '#020617',
          900: '#0f172a',
          800: '#1e293b',
          700: '#334155',
          600: '#475569',
          500: '#64748b',
          400: '#94a3b8',
          300: '#cbd5e1',
          200: '#e2e8f0',
          100: '#f1f5f9',
          50: '#f8fafc',
        },
        blue: {
          900: '#1e3a5f',
          800: '#1e40af',
          700: '#0369a1',
          600: '#0284c7',
          500: '#0ea5e9',
          400: '#38bdf8',
          300: '#7dd3fc',
          200: '#bae6fd',
          100: '#e0f2fe',
          50: '#f0f9ff',
        },
        emerald: {
          500: '#10b981',
          400: '#34d399',
        },
        red: {
          500: '#ef4444',
          400: '#f87171',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Monaco', 'Menlo', 'monospace'],
      },
      animation: {
        'pulse-dots': 'pulse-dots 1.5s infinite',
      },
      keyframes: {
        'pulse-dots': {
          '0%, 20%': { opacity: '0.4' },
          '50%': { opacity: '1' },
          '80%, 100%': { opacity: '0.4' },
        }
      }
    },
  },
  plugins: [],
}