import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // NeuralDash palette — driven by CSS vars for theme switching
        nd: {
          bg:       'var(--nd-bg)',
          panel:    'var(--nd-panel)',
          border:   'var(--nd-border)',
          primary:  'var(--nd-primary)',
          secondary:'var(--nd-secondary)',
          accent:   'var(--nd-accent)',
          text:     'var(--nd-text)',
          muted:    'var(--nd-muted)',
          success:  'var(--nd-success)',
          warning:  'var(--nd-warning)',
          danger:   'var(--nd-danger)',
        },
      },
      fontFamily: {
        sans: ['var(--font-primary)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'Fira Code', 'monospace'],
        display: ['var(--font-display)', 'sans-serif'],
      },
      animation: {
        'fade-in':      'fadeIn 0.2s ease-out',
        'slide-in-r':   'slideInRight 0.25s cubic-bezier(0.16,1,0.3,1)',
        'slide-in-l':   'slideInLeft 0.25s cubic-bezier(0.16,1,0.3,1)',
        'slide-up':     'slideUp 0.25s cubic-bezier(0.16,1,0.3,1)',
        'scale-in':     'scaleIn 0.2s cubic-bezier(0.16,1,0.3,1)',
        'pulse-ring':   'pulseRing 1.5s cubic-bezier(0.4,0,0.6,1) infinite',
        'shimmer':      'shimmer 1.5s linear infinite',
        'float':        'float 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn:       { from: { opacity: '0' }, to: { opacity: '1' } },
        slideInRight: { from: { transform: 'translateX(12px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        slideInLeft:  { from: { transform: 'translateX(-12px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        slideUp:      { from: { transform: 'translateY(12px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        scaleIn:      { from: { transform: 'scale(0.94)', opacity: '0' }, to: { transform: 'scale(1)', opacity: '1' } },
        pulseRing:    { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.4' } },
        shimmer:      { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        float:        { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
      },
      boxShadow: {
        'glow-primary': '0 0 20px color-mix(in srgb, var(--nd-primary) 35%, transparent)',
        'glow-accent':  '0 0 20px color-mix(in srgb, var(--nd-accent) 35%, transparent)',
        'widget':       '0 4px 24px rgba(0,0,0,0.4)',
        'panel':        '0 2px 12px rgba(0,0,0,0.3)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};

export default config;
