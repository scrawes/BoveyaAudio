/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        nardo: {
          950: "rgb(var(--n-950) / <alpha-value>)",
          900: "rgb(var(--n-900) / <alpha-value>)",
          850: "rgb(var(--n-850) / <alpha-value>)",
          800: "rgb(var(--n-800) / <alpha-value>)",
          700: "rgb(var(--n-700) / <alpha-value>)",
          600: "rgb(var(--n-600) / <alpha-value>)",
        },
        zinc: {
          100: "rgb(var(--z-100) / <alpha-value>)",
          200: "rgb(var(--z-200) / <alpha-value>)",
          300: "rgb(var(--z-300) / <alpha-value>)",
          400: "rgb(var(--z-400) / <alpha-value>)",
          500: "rgb(var(--z-500) / <alpha-value>)",
          600: "rgb(var(--z-600) / <alpha-value>)",
        },
        // Tüm renkler src/theme.css içindeki değişkenlerden ve yukarıdaki şampanya/adaçayı tonlarından gelir
        orange: {
          300: "rgb(var(--ac-300) / <alpha-value>)",
          400: "rgb(var(--ac-400) / <alpha-value>)",
          500: "rgb(var(--ac-500) / <alpha-value>)",
          600: "rgb(var(--ac-600) / <alpha-value>)",
        },
        emerald: {
          200: "rgb(200 217 207 / <alpha-value>)",
          300: "rgb(180 201 187 / <alpha-value>)",
          400: "rgb(147 171 155 / <alpha-value>)",
          500: "rgb(122 150 132 / <alpha-value>)",
          600: "rgb(100 127 110 / <alpha-value>)",
        },
        red: {
          200: "rgb(236 199 193 / <alpha-value>)",
          300: "rgb(220 159 149 / <alpha-value>)",
          400: "rgb(196 118 107 / <alpha-value>)",
          500: "rgb(178 94 83 / <alpha-value>)",
          600: "rgb(150 74 65 / <alpha-value>)",
        },
        amber: {
          200: "rgb(241 228 196 / <alpha-value>)",
          300: "rgb(235 220 184 / <alpha-value>)",
          400: "rgb(220 197 146 / <alpha-value>)",
          500: "rgb(205 178 122 / <alpha-value>)",
          600: "rgb(176 149 89 / <alpha-value>)",
        },
        sky: {
          300: "rgb(180 196 207 / <alpha-value>)",
          400: "rgb(150 170 185 / <alpha-value>)",
        },
        accent: {
          DEFAULT: "#f97316",
          hover: "#fb923c",
          muted: "rgba(249, 115, 22, 0.16)",
        },
      },
      fontFamily: {
        sans: ["DM Sans", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
};
