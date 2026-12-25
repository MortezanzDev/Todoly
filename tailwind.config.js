/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{html,js,jsx}'],
  theme: {
    extend: {
      colors: {
        ui: {
          bg: 'var(--bg)', surface: 'var(--surface)', card: 'var(--card)',
          elevated: 'var(--elevated)', hover: 'var(--hover)',
          border: 'var(--border)', 'border-strong': 'var(--border-hi)',
          text: 'var(--text)', secondary: 'var(--text-2)', muted: 'var(--text-3)',
          accent: 'var(--accent)', 'accent-light': 'var(--accent-2)',
          'accent-dim': 'var(--accent-dim)', 'accent-glow': 'var(--accent-glow)',
          success: 'var(--green)', danger: 'var(--red)', warning: 'var(--amber)',
        },
      },
    },
  },
  // The existing reset and Persian typography are retained during the migration.
  corePlugins: { preflight: false },
};
