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
        // Vurgu rengi CSS değişkenlerinden gelir: standart sürüm turuncu, Pro sürümü mor
        orange: {
          300: "rgb(var(--ac-300) / <alpha-value>)",
          400: "rgb(var(--ac-400) / <alpha-value>)",
          500: "rgb(var(--ac-500) / <alpha-value>)",
          600: "rgb(var(--ac-600) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "#f97316",
          hover: "#fb923c",
          muted: "rgba(249, 115, 22, 0.16)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
};
