import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // lifestyle.money Figma brand palette — amber/orange on cream
        brand: {
          50:  '#FFFBF0',
          100: '#FFF3CC',
          200: '#FFE599',
          300: '#FFD166',
          400: '#FFC233',
          500: '#F5A623',   // primary amber
          600: '#E8950C',
          700: '#C47A00',
          800: '#9A5F00',
          900: '#704400',
          950: '#3D2500',
        },
        cream: {
          DEFAULT: '#FFFBF0',
          50: '#FFFEF9',
          100: '#FFFBF0',
          200: '#FFF5D6',
        },
        // Card colours
        card: {
          gbp: '#4472F0',   // blue for GBP card
          eur: '#F5A623',   // amber for EUR card
          usd: '#22C55E',   // green for USD card
        },
        // Loyalty tier colours
        tier: {
          bronze:   '#CD7F32',
          silver:   '#C0C0C0',
          gold:     '#FFD700',
          platinum: '#E5E4E2',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      backgroundImage: {
        'page-gradient':    'linear-gradient(180deg, #FFF9E6 0%, #FFFEF9 60%, #FFF5D6 100%)',
        'header-gradient':  'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)',
        'gbp-card':         'linear-gradient(135deg, #4472F0 0%, #5B86F8 100%)',
        'eur-card':         'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)',
        'usd-card':         'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
      },
      boxShadow: {
        'card':    '0 2px 12px rgba(0, 0, 0, 0.08)',
        'card-lg': '0 4px 24px rgba(0, 0, 0, 0.10)',
        'btn':     '0 4px 14px rgba(245, 166, 35, 0.35)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};

export default config;
